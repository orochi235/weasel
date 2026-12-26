import { type Polyline, polylineAnchors } from '@weasel-js/geom/tessellate';
import type { Stroke } from '@weasel-js/paint';
import { emitCap, emitJoin, type JoinRim, makeSeg, type Seg, stepAt, taperForcesBevel } from './ribbon';
import { meetInnerEdges } from './innerJoins';
import { emitQuads } from './quads';
import { dotRing, ribbonRings } from './ribbonRings';

/** How a ribbon is drawn around its polyline. */
export interface RibbonStyle {
  width: number;
  join: NonNullable<Stroke['join']>;
  cap: NonNullable<Stroke['cap']>;
  miterLimit: number;
  varyingThreshold: number;
  /** Whether the segments of a turn meet along one edge inside it (`innerJoins`), the default,
   *  or each keep their whole quad: which covers the same ground, twice inside the turn. */
  meet?: boolean;
}

/** What {@link expandPolyline} appends to. `lengths`, where present, takes one
 *  arc length per vertex (see {@link expandPolyline}). */
export interface RibbonOut {
  verts: number[];
  idx: number[];
  anchorA: number[];
  anchorB: number[];
  anchorT: number[];
  lengths?: number[];
  /** Where present, takes each polyline's outline rings (`ribbonRings`), as flat x, y pairs. */
  rings?: number[][];
}

/** A polyline as {@link expandPolyline} reads it. */
export type RibbonPolyline = Polyline & {
  /** The direction a zero-length dash was cut from, which its square cap faces. */
  tangent?: readonly [number, number];
};

/**
 * Append the ribbon of `pl` to `out`.
 *
 * With `lengthsAt`, one arc length per point of `pl`, and `out.lengths` to
 * write into, each vertex also gets the arc length a shader clips it by: a segment's own projection onto it, so a cut
 * through the quad is square to it however its corners were moved, and a
 * join's or cap's whole geometry the length of the point it sits at, so it
 * shows exactly while that point does. A join's corners are its own copies
 * then, not the segments'.
 */
export function expandPolyline(
  pl: RibbonPolyline, style: RibbonStyle, out: RibbonOut, lengthsAt?: ArrayLike<number>,
): void {
  const { verts, idx, anchorA, anchorB, anchorT } = out;
  const at = out.lengths ? lengthsAt : undefined;
  const half = style.width / 2;
  const pts = pl.points;
  const ptCount = pts.length / 2;
  const segCount = ptCount - 1;
  // A lone moveto is never stroked; a closed one is a zero-length subpath, as `M5 5Z` is.
  if (segCount < 1 && !(pl.closed && ptCount === 1)) return;

  // Anchor params per polyline point (set by extractPolylines; splitForDash
  // re-derives them on dash boundaries); absent, every point is its own anchor.
  const { anchorA: plA, anchorB: plB, anchorT: plT } = polylineAnchors(pl);
  const { segs, segSrcIdx, closerSrcIdx } = segsOf(pl, half);
  if (segs.length === 0) {
    if (style.cap !== 'butt') {
      const ring = emitDot(pl, style.cap, edgeAt(pl, half, 0, 1), edgeAt(pl, half, 0, -1), plA[0], plB[0], plT[0], out, at);
      out.rings?.push(ring);
    }
    return;
  }

  // Emit ribbon quads. For each emitted vertex, record the (A, B, t) of the
  // source polyline point that the geometric vertex sits at. Per-end
  // half-widths produce trapezoidal segments when the stroke tapers.
  const segBaseIdx: number[] = [];
  for (let s = 0; s < segs.length; s++) {
    const seg = segs[s];
    const startSrc = segSrcIdx[s];
    // End-source index for the seg. For closer (closed-path wraparound), end is point 0.
    const endSrc = (s === segs.length - 1 && pl.closed && closerSrcIdx >= 0) ? 0 : startSrc + 1;
    const base = verts.length / 2;
    segBaseIdx.push(base);
    const { nxUnit: nx, nyUnit: ny } = seg;
    // L0, R0 — at seg.ax/ay, the +n and −n edges.
    verts.push(seg.ax + nx * seg.posA, seg.ay + ny * seg.posA);
    anchorA.push(plA[startSrc]); anchorB.push(plB[startSrc]); anchorT.push(plT[startSrc]);
    verts.push(seg.ax - nx * seg.negA, seg.ay - ny * seg.negA);
    anchorA.push(plA[startSrc]); anchorB.push(plB[startSrc]); anchorT.push(plT[startSrc]);
    // L1, R1 — at seg.bx/by.
    verts.push(seg.bx + nx * seg.posB, seg.by + ny * seg.posB);
    anchorA.push(plA[endSrc]); anchorB.push(plB[endSrc]); anchorT.push(plT[endSrc]);
    verts.push(seg.bx - nx * seg.negB, seg.by - ny * seg.negB);
    anchorA.push(plA[endSrc]); anchorB.push(plB[endSrc]); anchorT.push(plT[endSrc]);
  }

  // Joins between consecutive segments.
  const joinCount = pl.closed ? segs.length : segs.length - 1;
  const inner = style.meet === false ? new Array<number>(joinCount).fill(-1) : meetInnerEdges(segs, segBaseIdx, pl.closed, verts);
  if (at && out.lengths) projectQuads(segs, segBaseIdx, segSrcIdx, at, verts, out.lengths);
  emitQuads(segs, segBaseIdx, joinCount, inner, out, (j) => {
    const src = segSrcIdx[(j + 1) % segs.length];
    anchorA.push(plA[src]); anchorB.push(plB[src]); anchorT.push(plT[src]);
    if (at && out.lengths) out.lengths[verts.length / 2 - 1] = at[src];
  });
  const joins: (JoinRim | null)[] = [];
  for (let j = 0; j < joinCount; j++) {
    const mark = markOf(out);
    const bevel = pl.bevels ? pl.bevels[segSrcIdx[(j + 1) % segs.length]] === 1 : undefined;
    joins[j] = emitJoin(segs, segBaseIdx, j, style.join, style.miterLimit, style.varyingThreshold, verts, idx, anchorA, anchorB, anchorT, segSrcIdx, plA, plB, plT, inner[j], bevel);
    if (at) ownVertices(out, mark, at[segSrcIdx[(j + 1) % segs.length]]);
  }

  // Caps, from the local edges at each end.
  let startCap: number[] = [], endCap: number[] = [];
  if (!pl.closed && style.cap !== 'butt') {
    // Each cap takes its params from the point its segment starts or ends at: a coincident point before the first
    // segment or after the last one draws nothing for the cap to belong to.
    const first = segs[0];
    const firstBase = segBaseIdx[0];
    const firstSrc = segSrcIdx[0];
    let mark = markOf(out);
    startCap = emitCap(first, firstBase + 0, firstBase + 1, false, first.posA, first.negA, style.cap, verts, idx, anchorA, anchorB, anchorT, plA[firstSrc], plB[firstSrc], plT[firstSrc]);
    if (at) ownVertices(out, mark, at[firstSrc], false);

    const last = segs[segs.length - 1];
    const lastBase = segBaseIdx[segs.length - 1];
    const lastSrc = segSrcIdx[segs.length - 1] + 1;
    mark = markOf(out);
    endCap = emitCap(last, lastBase + 2, lastBase + 3, true, last.posB, last.negB, style.cap, verts, idx, anchorA, anchorB, anchorT, plA[lastSrc], plB[lastSrc], plT[lastSrc]);
    if (at) ownVertices(out, mark, at[lastSrc], false);
  }
  out.rings?.push(...ribbonRings({ segs, segBase: segBaseIdx, closed: pl.closed, joins, inner, startCap, endCap }, verts));
}

/** How far point `i`'s edge on the +n side (`side` 1) or the −n side (−1) sits from `pl`: its width and
 *  offset where it carries them, else `half`. */
function edgeAt(pl: Polyline, half: number, i: number, side: 1 | -1): number {
  const W = pl.widths, O = pl.offsets;
  return (W ? W[i] / 2 : half) + side * (O ? O[i] : 0);
}

/** `pl`'s segments of some length, each with the index of the point it starts at, and a closed one's closer. */
function segsOf(pl: Polyline, half: number): { segs: Seg[]; segSrcIdx: number[]; closerSrcIdx: number } {
  const pos = (i: number) => edgeAt(pl, half, i, 1);
  const neg = (i: number) => edgeAt(pl, half, i, -1);
  const pts = pl.points;
  const ptCount = pts.length / 2;
  const segs: Seg[] = [];
  const segSrcIdx: number[] = [];
  for (let s = 0; s < ptCount - 1; s++) {
    const seg = makeSeg(pts[s * 2], pts[s * 2 + 1], pts[(s + 1) * 2], pts[(s + 1) * 2 + 1], pos(s), neg(s), pos(s + 1), neg(s + 1));
    if (seg) {
      segs.push(seg);
      segSrcIdx.push(s);
    }
  }
  let closerSrcIdx = -1;
  if (pl.closed && segs.length >= 1) {
    const last = segs[segs.length - 1];
    const first = segs[0];
    // Closer: from last point back to point 0, with the edges resolved at those source indices.
    const closer = makeSeg(last.bx, last.by, first.ax, first.ay, pos(ptCount - 1), neg(ptCount - 1), pos(0), neg(0));
    if (closer) {
      segs.push(closer);
      closerSrcIdx = ptCount - 1;
      segSrcIdx.push(closerSrcIdx);
    }
  }
  return { segs, segSrcIdx, closerSrcIdx };
}

/**
 * Per point of `pl`, 1 where its join bevels for the taper of the segments
 * meeting there, as {@link expandPolyline} draws `pl` under `style`; undefined
 * for a polyline of uniform width, whose joins never do. Read once on a whole
 * line, before any inset, trim or dash cuts it, and carried as `pl.bevels`.
 */
export function joinBevels(pl: Polyline, style: RibbonStyle): Uint8Array | undefined {
  if (!pl.widths && !pl.offsets) return undefined;
  const { segs, segSrcIdx } = segsOf(pl, style.width / 2);
  const out = new Uint8Array(pl.points.length / 2);
  const joins = pl.closed ? segs.length : segs.length - 1;
  for (let j = 0; j < joins; j++) {
    const next = (j + 1) % segs.length;
    if (taperForcesBevel(segs[j], segs[next], style.varyingThreshold)) out[segSrcIdx[next]] = 1;
  }
  return out;
}

interface Mark { vertex: number; index: number }

const markOf = (out: RibbonOut): Mark => ({ vertex: out.verts.length / 2, index: out.idx.length });

/** Each quad vertex's arc length: its segment start's, plus how far along the segment it projects. */
function projectQuads(
  segs: readonly Seg[], segBaseIdx: readonly number[], segSrcIdx: readonly number[],
  at: ArrayLike<number>, verts: readonly number[], lengths: number[],
): void {
  for (let s = 0; s < segs.length; s++) {
    const seg = segs[s];
    const ux = (seg.bx - seg.ax) / seg.len, uy = (seg.by - seg.ay) / seg.len;
    const s0 = at[segSrcIdx[s]];
    for (let k = 0; k < 4; k++) {
      const v = segBaseIdx[s] + k;
      lengths[v] = s0 + (verts[v * 2] - seg.ax) * ux + (verts[v * 2 + 1] - seg.ay) * uy;
    }
  }
}

/**
 * Give everything emitted since `mark` the arc length `s`. With `copy`, the
 * older vertices its triangles reach are first copied, so that length does not
 * overwrite the quads' own.
 */
function ownVertices(out: RibbonOut, mark: Mark, s: number, copy = true): void {
  const { verts, idx, anchorA, anchorB, anchorT } = out;
  const lengths = out.lengths!;
  if (copy) {
    const copies = new Map<number, number>();
    for (let i = mark.index; i < idx.length; i++) {
      const v = idx[i];
      if (v >= mark.vertex) continue;
      let c = copies.get(v);
      if (c === undefined) {
        c = verts.length / 2;
        verts.push(verts[v * 2], verts[v * 2 + 1]);
        anchorA.push(anchorA[v]); anchorB.push(anchorB[v]); anchorT.push(anchorT[v]);
        copies.set(v, c);
      }
      idx[i] = c;
    }
  }
  for (let v = mark.vertex; v < verts.length / 2; v++) lengths[v] = s;
}

/**
 * The caps of a polyline that never leaves its first point, open or closed, which SVG
 * strokes for a round or square cap: a disc, or a square turned to `tangent`,
 * the direction of the line a zero-length dash was cut from, or else the x axis.
 * Returns its outline ring.
 */
function emitDot(
  pl: Polyline & { tangent?: readonly [number, number] }, cap: RibbonStyle['cap'], pos: number, neg: number,
  a: number, b: number, t: number, out: RibbonOut, at?: ArrayLike<number>,
): number[] {
  const { verts, idx, anchorA, anchorB, anchorT } = out;
  const x = pl.points[0], y = pl.points[1];
  const [tx, ty] = pl.tangent ?? [1, 0];
  const mark = markOf(out);
  const left = verts.length / 2;
  verts.push(x - ty * pos, y + tx * pos, x + ty * neg, y - tx * neg);
  anchorA.push(a, a); anchorB.push(b, b); anchorT.push(t, t);
  const step = stepAt(x, y);
  const ahead = makeSeg(x, y, x + tx * step, y + ty * step, pos, neg, pos, neg)!;
  const behind = makeSeg(x - tx * step, y - ty * step, x, y, pos, neg, pos, neg)!;
  const aheadRim = emitCap(ahead, left, left + 1, false, pos, neg, cap, verts, idx, anchorA, anchorB, anchorT, a, b, t);
  const behindRim = emitCap(behind, left, left + 1, true, pos, neg, cap, verts, idx, anchorA, anchorB, anchorT, a, b, t);
  if (at) ownVertices(out, mark, at[0], false);
  return dotRing(left, aheadRim, behindRim, verts);
}
