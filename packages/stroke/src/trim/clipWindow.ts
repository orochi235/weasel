import { pathLengthTable, lerp, type CurvePosition, type Path } from '@weasel-js/geom';
import {
  anchorParamsBetween, type Mesh, polylineAnchors, polylineAtCurve, type Polyline, type PolylinePlace, trimPolyline,
} from '@weasel-js/geom/tessellate';
import type { StrokeTrim } from '@weasel-js/paint';
import { dashPolylines, type MeasuredPolyline } from '../tessellate/dash';
import { expandPolyline, type RibbonOut, type RibbonStyle } from '../tessellate/expandPolyline';
import { emitCap, makeSeg, stepAt } from '../tessellate/ribbon';
import { ribbonMesh } from '../tessellate/stroke';
import { coordsOutOfMetric, polylineIntoMetric } from '../tessellate/metric';
import type { ClipRibbon, ClipSubpath } from './clipRibbon';
import { spanReach, trimSpan } from './trimSpan';
import { shortStretch } from './windowPolylines';

const EPS = 1e-9;

/** The bound of a window that cuts nothing on that side: past any length a float32 holds. */
const UNCUT = (2 - 2 ** -23) * 2 ** 127;

/** Some of a {@link ClipRibbon}'s triangles, and the window of lengths they are clipped to. */
export interface ClipRange {
  firstIndex: number;
  indexCount: number;
  /** The lengths along its own subpath a fragment must fall between, ends included; a cut's bound is one float32
   *  step inside it, and an uncut side's is past any length. */
  from: number;
  to: number;
}

/** What one trim draws of a {@link ClipRibbon}. */
export interface ClipWindow {
  /** What to draw of the ribbon, in order: each subpath the trim cuts in a range of its own, and
   *  those between, which it covers whole, in one. At most three; none where `ends` is all there is. */
  ranges: ClipRange[];
  /** What the window draws beside the clipped ribbon, where a cut ends it, or `null` for nothing. */
  ends: Mesh | null;
  /** How many indices of `ends` belong before the body ranges. */
  startIndexCount?: number;
}

/**
 * The window `trim` clips `ribbon` to, `path` being the authored path the
 * ribbon was built from; no trim, the whole ribbon. Null when it draws nothing. It ends where
 * `tessellateStroke` would cut the trimmed run, the run's insets taken, but
 * on the flattening's chord rather than on the curve beside it.
 *
 * A fragment shader decides a whole pixel at its center, so a multisampled
 * edge it cuts is not antialiased the way a triangle's is. Each cut end is
 * drawn as geometry instead, in `ends`: the run's last `2 * seam` up to the
 * cut, with its cap, and the window stops `seam` short of it. A `seam` of a
 * pixel or more puts the shader's edge under that geometry, which overlaps
 * the ribbon there: so the ribbon is to be opaque. Every length, `seam`
 * included, is in the ribbon's measure: its metric's, where it has one.
 */
export function clipWindow(ribbon: ClipRibbon, path: Path, trim: StrokeTrim | undefined, seam = 0): ClipWindow | null {
  const subs = ribbon.subpaths;
  if (subs.length === 0) return null;
  // No trim covers every subpath, a path of only dots included, whose trim `{}` spans no length.
  if (trim === undefined) return { ranges: rangesOf(subs, 0, subs.length - 1, -UNCUT, UNCUT), ends: null };
  const span = trimSpan(path, trim);
  if (!span) return null;
  const first = Math.max(span.from.run, 0);
  const last = Math.min(span.to.run, subs.length - 1);
  if (first > last) return null;
  const table = pathLengthTable(path);
  const authored = spanReach(table, span);
  const placeOf = (r: number, pos: CurvePosition) =>
    (pos.run === r ? polylineAtCurve(subs[r].polyline, pos.segment, pos.t, table.runs[r]) : null);
  // Whether a cut, not a run's own end, bounds the window there, as the path answers it.
  const cutsStart = span.from.run === first && !authored.atStart, cutsEnd = span.to.run === last && !authored.atEnd;
  const start = placeOf(first, span.from), end = placeOf(last, span.to);
  const lo = start ? inRibbonMeasure(subs[first], start.length) : 0;
  const hi = end ? inRibbonMeasure(subs[last], end.length) : subs[last].length;
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] };
  const drawShort = (sub: ClipSubpath, a: PolylinePlace | null, b: PolylinePlace | null, s: number) =>
    drawStretch(sub, shortStretch(sub.polyline, span, a, b), s, ribbon, out);
  if (first === last && (cutsStart || cutsEnd) && hi - lo <= EPS && !authored.isDot(first)) {
    drawShort(subs[first], start, end, lo);
    const ends = meshOf(out, path, ribbon);
    return ends && { ranges: [], ends };
  }

  const { startInset, endInset } = ribbon;
  // A dot the window reaches at its very start or end is drawn whole, as `windowPolylines` draws it.
  const r0 = Math.max(authored.runs[0], 0), r1 = Math.min(authored.runs[1], subs.length - 1);
  const head = subs[r0], tail = subs[r1];
  const cutsHead = cutsStart && r0 === first;
  const cutsTail = cutsEnd && r1 === last;
  // Uncut, a closed subpath's whole build and an open one's own cap both show.
  let from = cutsHead ? lo + (head.polyline.closed ? 0 : startInset) : -UNCUT;
  let to = cutsTail ? hi - (tail.polyline.closed ? 0 : endInset) : UNCUT;
  const alone = r0 === r1;
  if (alone && from >= to) return null;

  const reach = Math.max(seam, 0) * 2;
  const headTo = Math.min(from + reach, head.length, alone ? to : UNCUT);
  const tailFrom = Math.max(to - reach, 0, alone ? from : 0);
  if (alone && cutsHead && cutsTail && headTo >= tailFrom) {
    drawSpan(head, ribbon.style, from, to, true, true, out);
    return { ranges: [], ends: meshOf(out, path, ribbon) };
  }
  // Each cut bound is exclusive in the shader's float32, so a join whose lengths all equal the cut is clipped.
  if (cutsHead) {
    if (head.length - lo <= EPS) drawShort(head, start, null, lo);
    drawSpan(head, ribbon.style, from, headTo, true, false, out);
    from = float32Past(from + seam, true);
  }
  const startIndexCount = out.idx.length;
  if (cutsTail) {
    if (hi <= EPS) drawShort(tail, null, end, 0);
    drawSpan(tail, ribbon.style, tailFrom, to, false, true, out);
    to = float32Past(to - seam, false);
  }
  return { ranges: rangesOf(subs, r0, r1, from, to), ends: meshOf(out, path, ribbon), startIndexCount };
}

/** Subpaths `r0` to `r1`, whose triangles follow one another, with `from` bounding the first and `to` the last. */
function rangesOf(subs: readonly ClipSubpath[], r0: number, r1: number, from: number, to: number): ClipRange[] {
  const head = subs[r0], tail = subs[r1];
  const endOf = (s: ClipSubpath) => s.firstIndex + s.indexCount;
  const out: ClipRange[] = [];
  const push = (firstIndex: number, end: number, lo: number, hi: number) => {
    if (end > firstIndex) out.push({ firstIndex, indexCount: end - firstIndex, from: lo, to: hi });
  };
  if (r0 === r1) {
    push(head.firstIndex, endOf(head), from, to);
    return out;
  }
  const cutsHead = from !== -UNCUT, cutsTail = to !== UNCUT;
  if (cutsHead) push(head.firstIndex, endOf(head), from, UNCUT);
  push(cutsHead ? endOf(head) : head.firstIndex, cutsTail ? tail.firstIndex : endOf(tail), -UNCUT, UNCUT);
  if (cutsTail) push(tail.firstIndex, endOf(tail), -UNCUT, to);
  return out;
}

const F32 = new Float32Array(1);
const I32 = new Int32Array(F32.buffer);

/** The float32 one step above (`up`) or below the float32 nearest `x`. */
function float32Past(x: number, up: boolean): number {
  F32[0] = x;
  const r = F32[0];
  if (r === 0) return (up ? 1 : -1) * 2 ** -149;
  I32[0] += (r > 0) === up ? 1 : -1;
  return F32[0];
}

function meshOf(out: RibbonOut, path: Path, ribbon: ClipRibbon): Mesh | null {
  if (out.idx.length === 0) return null;
  const mesh = ribbonMesh(out, path);
  if (ribbon.metric) coordsOutOfMetric(mesh.vertices, ribbon.metric);
  return mesh;
}

/** `length`, along `sub`'s world flattening, in the ribbon's measure. */
function inRibbonMeasure(sub: ClipSubpath, length: number): number {
  const m = sub.measure;
  if (m === undefined) return length;
  const { world, ribbon } = m;
  let lo = 0, hi = world.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (world[mid] <= length) lo = mid;
    else hi = mid;
  }
  const span = world[hi] - world[lo];
  const f = span > EPS ? Math.min(Math.max((length - world[lo]) / span, 0), 1) : 0;
  return lerp(ribbon[lo], ribbon[hi], f);
}

/**
 * Everything the ribbon strokes of `sub` between lengths `a` and `b`, with a cap at
 * each piece's own end inside that span and, where `capA` or `capB`, at a cut
 * at `a` or `b`. Which pieces that takes is {@link inSpan}'s answer.
 */
function drawSpan(
  { pieces }: ClipSubpath, style: RibbonStyle, a: number, b: number, capA: boolean, capB: boolean, out: RibbonOut,
): void {
  const butt = { ...style, cap: 'butt' as const };
  for (let k = firstPieceReaching(pieces, a); k < pieces.length; k++) {
    const piece = pieces[k];
    const L = piece.lengths!;
    const p0 = L[0], p1 = L[L.length - 1];
    if (p0 > b + EPS) break;
    if (!inSpan(p0, p1, a, b, capA, capB)) continue;
    // A dot has no chord to cut or cap from: it is drawn whole, as the ribbon draws it.
    if (p1 - p0 <= EPS) {
      expandPolyline(piece, style, out);
      continue;
    }
    const s0 = Math.max(a, p0), s1 = Math.min(b, p1);
    if (s1 - s0 > EPS) expandPolyline(sliced(piece, s0, s1), butt, out);
    if (style.cap === 'butt') continue;
    if (p0 >= a - EPS) capAt(endStation(piece, false, style.width), false, style.cap, out);
    else if (capA) capAt(stationAt(piece, s0, true, style.width), false, style.cap, out);
    if (p1 <= b + EPS) capAt(endStation(piece, true, style.width), true, style.cap, out);
    else if (capB) capAt(stationAt(piece, s1, false, style.width), true, style.cap, out);
  }
}

/**
 * Whether a dash piece from length `p0` to `p1` belongs to the stretch from `a` to `b` a cut end rebuilds, lengths
 * within rounding counting as one, since the dash walk and the cut reach them by different sums. A dot belongs
 * where it lies in `[a, b]`, ends included. A piece with length belongs where it overlaps `(a, b)`, or starts at a cut
 * at `a` (`capA`) or ends at one at `b` (`capB`), whose cap it draws; one that only ends at `a` or starts at `b`
 * stays out, as the trimmed run leaves it out.
 */
function inSpan(p0: number, p1: number, a: number, b: number, capA: boolean, capB: boolean): boolean {
  if (p1 - p0 <= EPS) return p0 >= a - EPS && p1 <= b + EPS;
  if (p0 < b - EPS && p1 > a + EPS) return true;
  return (capA && Math.abs(p0 - a) <= EPS) || (capB && Math.abs(p1 - b) <= EPS);
}

/** Draw `stretch`, a world piece starting at length `s` along `sub`, inset and dashed as `tessellateStroke` draws
 *  the same run: its pattern `s` in, as a run cut there starts. */
function drawStretch(
  sub: ClipSubpath, stretch: Polyline | null, s: number, ribbon: ClipRibbon, out: RibbonOut,
): void {
  if (!stretch) return;
  if (ribbon.metric) polylineIntoMetric(stretch, ribbon.metric);
  const run = sub.polyline.closed ? stretch : trimPolyline(stretch, ribbon.startInset, ribbon.endInset);
  if (!run) return;
  const { dash } = ribbon;
  const pieces = dash ? dashPolylines([run], dash.pattern, [s], dash.length, dash.offset) : [run];
  for (const piece of pieces) expandPolyline(piece, ribbon.style, out);
}

/** The index of the first piece whose lengths reach `s`, within rounding: the first {@link inSpan} can take. */
function firstPieceReaching(pieces: readonly MeasuredPolyline[], s: number): number {
  let lo = 0, hi = pieces.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const L = pieces[mid].lengths!;
    if (L[L.length - 1] < s - EPS) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

interface Station { x: number; y: number; w: number; o: number; ux: number; uy: number; a: number; b: number; t: number }

/** Where `piece` is at length `s`, and the chord it is on: the one arriving there, or with `leaving` the one
 *  leaving, past any of no length, or the last before them where none with length follows. */
function stationAt(piece: MeasuredPolyline, s: number, leaving: boolean, width: number): Station | null {
  const L = piece.lengths!;
  const p = piece.points;
  let i = 0;
  while (i < L.length - 2 && (leaving ? L[i + 1] <= s : L[i + 1] < s)) i++;
  while (i < L.length - 2 && L[i + 1] - L[i] <= EPS) i++;
  while (i > 0 && L[i + 1] - L[i] <= EPS) i--;
  const span = L[i + 1] - L[i];
  if (!(span > EPS)) return null;
  const f = Math.min(Math.max((s - L[i]) / span, 0), 1);
  const along = (a: ArrayLike<number>) => lerp(a[i], a[i + 1], f);
  const W = piece.widths, O = piece.offsets;
  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(piece);
  const [a, b, t] = anchorParamsBetween(A[i], B[i], T[i], A[i + 1], B[i + 1], T[i + 1], f);
  return {
    a, b, t,
    x: lerp(p[i * 2], p[i * 2 + 2], f),
    y: lerp(p[i * 2 + 1], p[i * 2 + 3], f),
    w: W ? along(W) : width,
    o: O ? along(O) : 0,
    ux: (p[i * 2 + 2] - p[i * 2]) / span,
    uy: (p[i * 2 + 3] - p[i * 2 + 1]) / span,
  };
}

/** `piece`'s own last point (`atEnd`) or first, facing along the chord there, however short: the one the whole
 *  ribbon caps. */
function endStation(piece: MeasuredPolyline, atEnd: boolean, width: number): Station | null {
  const p = piece.points;
  const n = p.length / 2;
  const at = atEnd ? n - 1 : 0, inward = atEnd ? -1 : 1;
  let j = at + inward;
  while (j >= 0 && j < n && p[j * 2] === p[at * 2] && p[j * 2 + 1] === p[at * 2 + 1]) j += inward;
  if (j < 0 || j >= n) return null;
  const x = p[at * 2], y = p[at * 2 + 1];
  const dx = (x - p[j * 2]) * -inward, dy = (y - p[j * 2 + 1]) * -inward;
  const len = Math.hypot(dx, dy);
  const { widths: W, offsets: O } = piece;
  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(piece);
  return {
    x, y, ux: dx / len, uy: dy / len, w: W ? W[at] : width, o: O ? O[at] : 0,
    a: A[at], b: B[at], t: T[at],
  };
}

/** `piece` between lengths `s0` and `s1`. Where either is the piece's own end its points there are kept
 *  as they are, a last chord too short to measure and the corner before it included. */
function sliced(piece: MeasuredPolyline, s0: number, s1: number): MeasuredPolyline {
  const L = piece.lengths!;
  const p = piece.points;
  const W = piece.widths, O = piece.offsets, V = piece.bevels;
  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(piece);
  const points: number[] = [], lengths: number[] = [], widths: number[] = [], offsets: number[] = [];
  const as: number[] = [], bs: number[] = [], ts: number[] = [], bevels: number[] = [];
  const push = (x: number, y: number, s: number, w: number, o: number, a: number, b: number, t: number, v: number) => {
    points.push(x, y); lengths.push(s); widths.push(w); offsets.push(o); as.push(a); bs.push(b); ts.push(t); bevels.push(v);
  };
  const n = L.length;
  const ownStart = s0 <= L[0], ownEnd = s1 >= L[n - 1];
  const first = ownStart ? endStation(piece, false, 0)! : stationAt(piece, s0, true, 0)!;
  push(first.x, first.y, s0, first.w, first.o, first.a, first.b, first.t, 0);
  for (let i = 1; i < n - 1; i++) {
    if ((ownStart || L[i] > s0 + EPS) && (ownEnd || L[i] < s1 - EPS)) {
      push(p[i * 2], p[i * 2 + 1], L[i], W ? W[i] : 0, O ? O[i] : 0, A[i], B[i], T[i], V ? V[i] : 0);
    }
  }
  const last = ownEnd ? endStation(piece, true, 0)! : stationAt(piece, s1, false, 0)!;
  push(last.x, last.y, s1, last.w, last.o, last.a, last.b, last.t, 0);
  return {
    points, closed: false, ...(piece.origin ? { origin: piece.origin } : {}),
    anchorA: Uint32Array.from(as), anchorB: Uint32Array.from(bs), anchorT: Float32Array.from(ts),
    lengths: Float64Array.from(lengths),
    ...(W ? { widths: Float32Array.from(widths) } : {}),
    ...(O ? { offsets: Float32Array.from(offsets) } : {}),
    ...(V ? { bevels: Uint8Array.from(bevels) } : {}),
  };
}

/** A cap at `st`, past the end of the line there (`atEnd`) or before its start. */
function capAt(st: Station | null, atEnd: boolean, cap: RibbonStyle['cap'], out: RibbonOut): void {
  if (!st) return;
  const { x, y, ux, uy } = st;
  const pos = st.w / 2 + st.o, neg = st.w / 2 - st.o;
  const step = stepAt(x, y);
  const dx = ux * step, dy = uy * step;
  const seg = atEnd ? makeSeg(x - dx, y - dy, x, y, pos, neg, pos, neg) : makeSeg(x, y, x + dx, y + dy, pos, neg, pos, neg);
  if (!seg) return;
  const left = out.verts.length / 2;
  out.verts.push(x + seg.nxUnit * pos, y + seg.nyUnit * pos, x - seg.nxUnit * neg, y - seg.nyUnit * neg);
  out.anchorA.push(st.a, st.a); out.anchorB.push(st.b, st.b); out.anchorT.push(st.t, st.t);
  emitCap(seg, left, left + 1, atEnd, pos, neg, cap, out.verts, out.idx, out.anchorA, out.anchorB, out.anchorT, st.a, st.b, st.t);
}
