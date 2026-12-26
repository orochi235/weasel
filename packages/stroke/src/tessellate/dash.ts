import type { Path } from '@weasel-js/geom';
import { anchorParamsBetween, extractPolylines, type Polyline, polylineAnchors } from '@weasel-js/geom/tessellate';
import { dashPattern, dashPhase } from '@weasel-js/paint';
import { lerp } from '@weasel-js/geom';
import type { RibbonPolyline, RibbonStyle } from './expandPolyline';
import { capsFill } from './ribbon';

/** A polyline whose points may also carry their arc length along a longer
 *  line it was cut from, which dashing carries to each dash. */
export type MeasuredPolyline = RibbonPolyline & { lengths?: Float64Array };

/** The caps dashes are drawn with, `width` wide where a polyline carries no widths of its own. */
type Caps = Pick<RibbonStyle, 'cap' | 'width'>;

/** One "on" run being collected: points with their anchor params and, when
 *  the source carries them, widths, offsets and lengths. */
interface Run {
  pts: number[];
  a: number[];
  b: number[];
  t: number[];
  w: number[] | null;
  o: number[] | null;
  l: number[] | null;
  v: number[] | null;
  origin: Polyline['origin'];
}

/** One point of the source walk, or a point between two of them. */
interface At {
  x: number; y: number;
  a: number; b: number; t: number;
  w: number;
  o: number;
  l: number;
  /** The `bevels` flag, 0 at a point between two. */
  v: number;
}

/** Which optional channels a run carries, and the origin its points are measured from. */
interface Channels { w: boolean; o: boolean; l: boolean; v: boolean; origin: Polyline['origin'] }

function runFrom(p: At, has: Channels): Run {
  return {
    pts: [p.x, p.y], a: [p.a], b: [p.b], t: [p.t],
    w: has.w ? [p.w] : null, o: has.o ? [p.o] : null, l: has.l ? [p.l] : null, v: has.v ? [p.v] : null,
    origin: has.origin,
  };
}

function extend(run: Run, p: At): void {
  run.pts.push(p.x, p.y); run.a.push(p.a); run.b.push(p.b); run.t.push(p.t);
  run.w?.push(p.w);
  run.o?.push(p.o);
  run.l?.push(p.l);
  run.v?.push(p.v);
}

function toPolyline(run: Run, closed = false): MeasuredPolyline {
  const pl: MeasuredPolyline = {
    points: run.pts,
    closed,
    anchorA: new Uint32Array(run.a),
    anchorB: new Uint32Array(run.b),
    anchorT: new Float32Array(run.t),
  };
  if (run.origin) pl.origin = run.origin;
  if (run.w) pl.widths = new Float32Array(run.w);
  if (run.o) pl.offsets = new Float32Array(run.o);
  if (run.l) pl.lengths = new Float64Array(run.l);
  if (run.v) pl.bevels = new Uint8Array(run.v);
  return pl;
}

/**
 * The dashed runs of every polyline of one path. Whether the pattern is too
 * fine to dash is decided once for the whole path, as a PDF reader's own
 * stroke operator would, so no subpath goes solid while its neighbor dashes.
 * `length` is the path length that decision reads, the polylines' own by
 * default; a trimmed stroke passes its untrimmed one. `phases[i]` starts
 * `polylines[i]`'s pattern that far in (see {@link splitForDash}), and
 * `offset`, the stroke's `dashOffset`, moves every one of them further. With
 * `caps`, a gap along a straight run that they cover (`capsFill`) is drawn as
 * dash.
 */
export function dashPolylines(
  polylines: readonly MeasuredPolyline[], pattern: readonly number[] | undefined, phases?: readonly number[],
  length = polylinesLength(polylines), offset = 0, caps?: Caps,
): MeasuredPolyline[] {
  const dash = dashPattern(pattern, length);
  if (dash === 'solid') return [...polylines];
  if (dash === 'non-finite') return [];
  const at = Number.isFinite(offset) ? offset : 0;
  return polylines.flatMap((pl, i) => dashRuns(pl, dash, (phases?.[i] ?? 0) + at, caps));
}

/**
 * The length a dash pattern runs along `path`, every subpath included: what a
 * writer handing the dash to another stroker passes to `dashPattern`.
 */
export function dashRunLength(path: Path): number {
  return polylinesLength(extractPolylines(path));
}

/** The length the dash walks along every polyline, closing segments included. */
export function polylinesLength(polylines: readonly Polyline[]): number {
  return polylines.reduce((sum, pl) => sum + polylineLength(pl), 0);
}

/** The length `splitForDash` walks, the closing segment included. */
function polylineLength(pl: Polyline): number {
  const p = pl.points;
  const n = p.length / 2;
  let len = 0;
  for (let i = 1; i < n; i++) len += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  if (pl.closed && n > 1) len += Math.hypot(p[0] - p[n * 2 - 2], p[1] - p[n * 2 - 1]);
  return len;
}

/**
 * The distance under which two of `pl`'s lengths count as one: float noise at
 * the size of its coordinates, its length, and the phase it is dashed from.
 */
function noiseFloor(pl: Polyline, length: number, phase: number): number {
  let size = Math.max(length, Number.isFinite(phase) ? Math.abs(phase) : 0);
  for (const v of pl.points) size = Math.max(size, Math.abs(v));
  return size * 1e-12;
}

/**
 * Split a polyline into open sub-polylines for the "on" portions of a dash
 * pattern. Each output sub-polyline gets caps from the stroke's `cap` setting.
 * The "off" portions become invisible gaps. Anchor params and per-point
 * widths and offsets are carried through: a dash boundary landing mid-segment takes
 * {@link anchorParamsBetween}'s params and the width interpolated there.
 * A dash {@link dashPattern} reads as solid along `pl` returns `pl` whole,
 * and a non-finite one returns nothing. `phase` is how far into the pattern
 * `pl`'s first point sits, so a run cut from a longer line keeps its pattern.
 */
export function splitForDash(pl: MeasuredPolyline, pattern: readonly number[], phase = 0): MeasuredPolyline[] {
  return dashRuns(pl, pattern, phase);
}

/** {@link splitForDash}, with neighboring dashes on one segment of `pl` as one dash where `caps` fill the gap between them. */
function dashRuns(pl: MeasuredPolyline, pattern: readonly number[], phase: number, caps?: Caps): MeasuredPolyline[] {
  const length = polylineLength(pl);
  const dash = dashPattern(pattern, length);
  if (dash === 'solid') return [pl];
  if (dash === 'non-finite') return [];
  const out: MeasuredPolyline[] = [];
  const ptCount = pl.points.length / 2;
  const { anchorA: plA, anchorB: plB, anchorT: plT } = polylineAnchors(pl);
  const W = pl.widths;
  const O = pl.offsets;
  const L = pl.lengths;
  const V = pl.bevels;
  const has: Channels = { w: !!W, o: !!O, l: !!L, v: !!V, origin: pl.origin };
  const pointAt = (i: number): At => ({
    x: pl.points[i * 2], y: pl.points[i * 2 + 1], a: plA[i], b: plB[i], t: plT[i],
    w: W ? W[i] : 0, o: O ? O[i] : 0, l: L ? L[i] : 0, v: V ? V[i] : 0,
  });

  // The segment the dash being collected starts on, and the one the last finished dash lies whole on, or -1.
  let from = 0, lastOn = -1;
  // Set once the phase is known: a closed line's first run is open at the walk's start and longer than a dot, so the
  // run still open where the walk comes back round is the same dash.
  let seamJoins = false;
  const finish = (run: Run, on: number, tangent?: readonly [number, number]): void => {
    const made: MeasuredPolyline & RibbonPolyline = { ...toPolyline(run), ...(tangent && { tangent }) };
    const whole = from === on ? on : -1;
    const last = out[out.length - 1];
    // A closed line's first dash may yet be joined to its last one, across the seam.
    if (caps && whole >= 0 && whole === lastOn && !(seamJoins && out.length === 1) && last && fills(last, made, caps)) {
      extendTo(last, made);
      return;
    }
    out.push(made);
    lastOn = whole;
  };

  const tol = noiseFloor(pl, length, phase);
  let { dashIdx, dashRemaining, onPhase } = patternStart(dash, phase, tol);
  // A dot due at the start waits for the first segment with a length, and points along it.
  let cur: Run | null = onPhase ? runFrom(pointAt(0), has) : null;
  const startsOnDot = onPhase && dash[dashIdx] <= tol;
  seamJoins = pl.closed && onPhase && !startsOnDot;

  let prevX = pl.points[0], prevY = pl.points[1];
  const segCount = pl.closed ? ptCount : ptCount - 1;
  // On a closed line, a dash ending on the last segment ends at the seam, where closeOut joins it.
  const seamSeg = pl.closed ? lastSegmentOver(pl, tol) : -1;

  // The direction of the segment being walked: what a zero-length dash's square cap faces.
  let tangent: readonly [number, number] = [1, 0];
  /**
   * End the dash or gap the walk reached `at` on segment `on`, and start the next, which begins on segment `next`.
   * A zero-length dash due there is drawn at once, facing the segment that got there: ink already down at a point
   * does not turn for whatever segment follows it. On a closed line the one due back at the seam is the start's,
   * already drawn when the start was a dot.
   */
  const flushAndAdvance = (at: At, on: number, next: number, atSeam = false) => {
    if (cur && cur.pts.length >= 4) finish(cur, on, tangent);
    const advance = () => {
      dashIdx = (dashIdx + 1) % dash.length;
      dashRemaining = dash[dashIdx];
      onPhase = !onPhase;
    };
    advance();
    for (let k = 0; onPhase && dashRemaining <= tol && k < dash.length; k++) {
      if (!(atSeam && startsOnDot)) {
        const dot = runFrom(at, has);
        extend(dot, at);
        from = on;
        finish(dot, on, tangent);
      }
      advance();
      if (dashRemaining > tol) break;
      advance();
    }
    cur = onPhase ? runFrom(at, has) : null;
    from = next;
  };

  for (let i = 0; i < segCount; i++) {
    const start = pointAt(i);
    const end = pointAt((i + 1) % ptCount);
    const segFullLen = Math.hypot(end.x - prevX, end.y - prevY);
    // A coincident point still carries its width, as a nib's corner does.
    if (segFullLen <= tol) {
      if (onPhase && cur) extend(cur, end);
      continue;
    }
    let segLen = segFullLen;
    let traveled = 0;
    tangent = [(end.x - prevX) / segFullLen, (end.y - prevY) / segFullLen];

    while (segLen > tol) {
      if (segLen <= dashRemaining) {
        if (onPhase && cur) extend(cur, end);
        dashRemaining -= segLen;
        prevX = end.x; prevY = end.y;
        segLen = 0;
        if (dashRemaining <= tol && !(onPhase && i === seamSeg)) flushAndAdvance(end, i, i + 1, i === seamSeg);
      } else {
        traveled += dashRemaining;
        const mid = pointBetween(start, end, traveled / segFullLen);
        if (onPhase && cur) extend(cur, mid);
        prevX = mid.x; prevY = mid.y;
        segLen = Math.hypot(end.x - prevX, end.y - prevY);
        flushAndAdvance(mid, i, i);
      }
    }
  }

  // A lone point walks no segment and puts down no ink.
  const tail: Run | null = cur;
  if (tail && tail.pts.length >= 4) {
    if (pl.closed) closeOut(tail, out, seamJoins);
    else finish(tail, tail.pts.length === 4 ? segCount - 1 : -1);
  }
  return out;
}

/** The point `frac` of the way from `start` to `end`, its anchor params and channels interpolated there. */
function pointBetween(start: At, end: At, frac: number): At {
  const [a, b, t] = anchorParamsBetween(start.a, start.b, start.t, end.a, end.b, end.t, frac);
  return {
    x: lerp(start.x, end.x, frac), y: lerp(start.y, end.y, frac),
    a, b, t, w: lerp(start.w, end.w, frac), o: lerp(start.o, end.o, frac),
    l: lerp(start.l, end.l, frac), v: 0,
  };
}

/** Where `phase` puts the start of a walk in `dash`: the entry it is in, how much of it is left, and whether it is
 *  a dash. An entry `phase` leaves within `tol` of its end is over, as the walk reads one. */
function patternStart(
  dash: readonly number[], phase: number, tol: number,
): { dashIdx: number; dashRemaining: number; onPhase: boolean } {
  let dashIdx = 0;
  let onPhase = true;
  let into = dashPhase(dash, phase);
  if (!(into > 0)) return { dashIdx, dashRemaining: dash[0], onPhase };
  while (into >= dash[dashIdx]) {
    // A zero-length dash the phase lands exactly on is due at the first point, as it would be mid-line.
    if (into === 0 && dash[dashIdx] === 0 && onPhase) break;
    into -= dash[dashIdx];
    dashIdx = (dashIdx + 1) % dash.length;
    onPhase = !onPhase;
  }
  const dashRemaining = dash[dashIdx] - into;
  if (dashRemaining <= tol && dash[dashIdx] > tol) {
    dashIdx = (dashIdx + 1) % dash.length;
    return { dashIdx, dashRemaining: dash[dashIdx], onPhase: !onPhase };
  }
  return { dashIdx, dashRemaining, onPhase };
}

/** Whether `a` and `b`, dashes on one segment, are one width throughout, and `caps` that wide fill the gap between them. */
function fills(a: MeasuredPolyline, b: MeasuredPolyline, caps: Caps): boolean {
  const even = (x: Float32Array | undefined, y: Float32Array | undefined): boolean =>
    !x || !y || (x[0] === x[1] && y[0] === x[0] && y[1] === x[0]);
  return even(a.widths, b.widths) && even(a.offsets, b.offsets)
    && Math.hypot(b.points[0] - a.points[2], b.points[1] - a.points[3]) <= capsFill(caps.cap, a.widths ? a.widths[0] : caps.width);
}

/** Moves the end of `a`, a dash on one segment, to that of `b`, a later one on it. */
function extendTo(a: MeasuredPolyline, b: MeasuredPolyline): void {
  a.points[2] = b.points[2];
  a.points[3] = b.points[3];
  a.anchorA![1] = b.anchorA![1];
  a.anchorB![1] = b.anchorB![1];
  a.anchorT![1] = b.anchorT![1];
  if (a.lengths && b.lengths) a.lengths[1] = b.lengths[1];
  if (a.bevels && b.bevels) a.bevels[1] = b.bevels[1];
}

/** The index of `pl`'s last closed-loop segment longer than `tol`. */
function lastSegmentOver(pl: Polyline, tol: number): number {
  const p = pl.points;
  const n = p.length / 2;
  for (let i = n - 1; i >= 0; i--) {
    const j = (i + 1) % n;
    if (Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]) > tol) return i;
  }
  return -1;
}

/**
 * Push the run still open at the end of a closed line's walk, which ends at the vertex it started from. Where
 * `seamJoins`, the first run was open at the start, so it and this one are one dash: pushed separately they would be
 * two capped ribbons meeting at the seam, the visible artifact whenever the pattern doesn't divide the perimeter.
 * Otherwise the start fell in a gap or on a dot, and this run is capped there, wherever else the line passes.
 */
function closeOut(tail: Run, out: MeasuredPolyline[], seamJoins: boolean): void {
  if (seamJoins && out.length > 0) {
    out[0] = joinAtSeam(toPolyline(tail), out[0]);
  } else if (seamJoins) {
    // Every gap fell outside the perimeter: the dash is the whole loop, and
    // a loop stroked as an open run seams at its own start vertex too.
    out.push(toPolyline({
      pts: tail.pts.slice(0, -2), a: tail.a.slice(0, -1), b: tail.b.slice(0, -1), t: tail.t.slice(0, -1),
      w: tail.w ? tail.w.slice(0, -1) : null, o: tail.o ? tail.o.slice(0, -1) : null,
      l: tail.l ? tail.l.slice(0, -1) : null, v: tail.v ? tail.v.slice(0, -1) : null, origin: tail.origin,
    }, true));
  } else {
    out.push(toPolyline(tail));
  }
}

/** `tail` continued by `head`, which starts where `tail` ends — the shared
 *  vertex is carried once, as `tail` has it. */
function joinAtSeam(tail: MeasuredPolyline, head: MeasuredPolyline): MeasuredPolyline {
  const pl: MeasuredPolyline = {
    points: [...tail.points, ...head.points.slice(2)],
    ...(tail.origin ? { origin: tail.origin } : {}),
    closed: false,
    anchorA: Uint32Array.from([...tail.anchorA!, ...head.anchorA!.subarray(1)]),
    anchorB: Uint32Array.from([...tail.anchorB!, ...head.anchorB!.subarray(1)]),
    anchorT: Float32Array.from([...tail.anchorT!, ...head.anchorT!.subarray(1)]),
  };
  if (tail.widths && head.widths) pl.widths = Float32Array.from([...tail.widths, ...head.widths.subarray(1)]);
  if (tail.offsets && head.offsets) pl.offsets = Float32Array.from([...tail.offsets, ...head.offsets.subarray(1)]);
  if (tail.lengths && head.lengths) pl.lengths = Float64Array.from([...tail.lengths, ...head.lengths.subarray(1)]);
  if (tail.bevels && head.bevels) pl.bevels = Uint8Array.from([...tail.bevels, ...head.bevels.subarray(1)]);
  return pl;
}
