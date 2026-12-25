/**
 * The pieces of a stroke ribbon: one straight segment with each edge its own
 * distance from the path at either end, and the caps and joins drawn from
 * those edges.
 */

import { DEG_TO_RAD } from '@weasel-js/geom';

export type Cap = 'butt' | 'round' | 'square';
export type Join = 'miter' | 'round' | 'bevel';

/** Per-segment data the join code needs. */
export interface Seg {
  ax: number; ay: number;
  bx: number; by: number;
  /** Unit perpendicular (rotated 90° CCW from direction). */
  nxUnit: number; nyUnit: number;
  /** How far the edge on the +n side (`pos`) and the −n side (`neg`) sits
   *  from the path at the start (a) and end (b). All equal for a uniform
   *  stroke; they differ when the polyline carries per-point widths or
   *  offsets. */
  posA: number; negA: number;
  posB: number; negB: number;
  len: number;
}

const ROUND_CAP_STEP_RAD = 10 * DEG_TO_RAD;

/**
 * The longest gap between two dashes of one straight line, each `width` wide, that their caps fill. Square caps
 * fill one as long as they reach together. Round ones leave a notch in each edge, `gap² / 4 width` deep between
 * true half discs, and deeper between the facets `emitCap` draws: up to this length, a filled gap is nearer the
 * true edge than the facets are.
 */
export function capsFill(cap: Cap, width: number): number {
  if (cap === 'square') return width;
  return cap === 'round' ? width * Math.tan(ROUND_CAP_STEP_RAD / 2) : 0;
}

/**
 * Emit a cap at one end of a segment. `leftIdx`/`rightIdx` are the buffer
 * indices of the L (perpendicular +n) and R (perpendicular -n) vertices at
 * the segment endpoint where the cap attaches, `pos` and `neg` from the path.
 * `atEnd` chooses which end of the segment to extend from (and which
 * cap-direction sign to use). The cap is centered between the two edges.
 * Returns the indices of the vertices it added along its rim, in order from L
 * to R.
 */
export function emitCap(
  seg: Seg, leftIdx: number, rightIdx: number, atEnd: boolean,
  pos: number, neg: number, cap: Cap,
  verts: number[], idx: number[],
  anchorA: number[], anchorB: number[], anchorT: number[],
  endA: number, endB: number, endT: number,
): number[] {
  // Outward direction = forward at end, backward at start.
  const sign = atEnd ? 1 : -1;
  const dx = (seg.bx - seg.ax) / seg.len * sign;
  const dy = (seg.by - seg.ay) / seg.len * sign;
  const half = (pos + neg) / 2;
  const shift = (pos - neg) / 2;
  const cx = (atEnd ? seg.bx : seg.ax) + seg.nxUnit * shift;
  const cy = (atEnd ? seg.by : seg.ay) + seg.nyUnit * shift;

  const nx = seg.nxUnit * half;
  const ny = seg.nyUnit * half;

  if (cap === 'square') {
    const ox = cx + dx * half;
    const oy = cy + dy * half;
    const lOut = verts.length / 2;
    verts.push(ox + nx, oy + ny);
    anchorA.push(endA); anchorB.push(endB); anchorT.push(endT);
    const rOut = verts.length / 2;
    verts.push(ox - nx, oy - ny);
    anchorA.push(endA); anchorB.push(endB); anchorT.push(endT);
    // Two triangles forming the cap rectangle, wound as the segments' quads are (positive area).
    if (atEnd) {
      idx.push(leftIdx, rOut, lOut, leftIdx, rightIdx, rOut);
    } else {
      idx.push(leftIdx, lOut, rOut, leftIdx, rOut, rightIdx);
    }
    return [lOut, rOut];
  }

  if (cap === 'round') {
    // The half disc is fanned from L rather than from its center: a vertex partway along the segment's end
    // edge, where the segment has none, cracks from it once the rasterizer snaps both.
    // Starting angle: direction from the center to L (= +n direction).
    const startAngle = Math.atan2(ny, nx);
    // Sweep 180° toward the outward direction. The outward unit is (dx, dy);
    // we rotate from +n to -n the "outward" way. The dot product of (dx, dy)
    // with the perpendicular tells us which way around the arc to go.
    // A start-cap (sign = -1) sweeps backward; end-cap (sign = +1) sweeps forward.
    const sweep = atEnd ? -Math.PI : Math.PI;
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / ROUND_CAP_STEP_RAD));
    const stepAngle = sweep / steps;

    const rim: number[] = [];
    let prevIdx = leftIdx;
    for (let i = 1; i < steps; i++) {
      const ang = startAngle + i * stepAngle;
      const fx = cx + Math.cos(ang) * half;
      const fy = cy + Math.sin(ang) * half;
      const newIdx = verts.length / 2;
      verts.push(fx, fy);
      anchorA.push(endA); anchorB.push(endB); anchorT.push(endT);
      if (prevIdx !== leftIdx) {
        if (atEnd) idx.push(prevIdx, leftIdx, newIdx);
        else       idx.push(prevIdx, newIdx, leftIdx);
      }
      rim.push(newIdx);
      prevIdx = newIdx;
    }
    if (atEnd) idx.push(prevIdx, leftIdx, rightIdx);
    else       idx.push(prevIdx, rightIdx, leftIdx);
    return rim;
  }
  return [];
}

/** How far a step along a unit direction from (x, y) goes to make a segment that direction: a unit step
 *  vanishes beside a coordinate past 2^53, and one scaled to it stays a fraction of it. */
export function stepAt(x: number, y: number): number {
  return Math.max(1, Math.abs(x), Math.abs(y)) * 2 ** -20;
}

export function makeSeg(
  ax: number, ay: number, bx: number, by: number,
  posA: number, negA: number, posB: number, negB: number,
): Seg | null {
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;
  return {
    ax, ay, bx, by,
    nxUnit: -dy / len, nyUnit: dx / len,
    posA, negA, posB, negB,
    len,
  };
}

/** Which edge is outside the turn from `a` to `b`: the −n side, turning toward +n (true), or the +n side
 *  (false); null going straight on. */
export function outsideOf(a: Seg, b: Seg): boolean | null {
  const adx = a.bx - a.ax, ady = a.by - a.ay;
  const bdx = b.bx - b.ax, bdy = b.by - b.ay;
  const cross = adx * bdy - ady * bdx;
  // Doubling straight back, only a round join covers anything, a half disc around the tip.
  const reverses = cross === 0 && adx * bdx + ady * bdy < 0;
  if (cross === 0 && !reverses) return null;
  return cross > 0 || reverses;
}

/**
 * Whether the outer edge at the join of `a` and `b` tapers along either by
 * more than `varyingThreshold`, which forces a bevel whatever the join's style
 * (`Stroke.varyingWidthJoinThreshold`).
 */
function tapersPast(a: Seg, b: Seg, onPositive: boolean, varyingThreshold: number): boolean {
  return outerTaper(a, onPositive) > varyingThreshold || outerTaper(b, onPositive) > varyingThreshold;
}

/** How far `s`'s outer edge (the −n one when `negative`) moves toward or away from the path along it, against the
 *  ribbon's narrower half-width there, read as a ratio: wider end over narrower for a stroke centered on its path.
 *  An edge offset across the path still measures by how far it moves. */
function outerTaper(s: Seg, negative: boolean): number {
  const moves = Math.abs(negative ? s.negB - s.negA : s.posB - s.posA);
  const half = Math.min(s.posA + s.negA, s.posB + s.negB) / 2;
  return 1 + moves / Math.max(1e-9, half);
}

/** Whether the join of `a` and `b` bevels for their taper, whatever its style. */
export function taperForcesBevel(a: Seg, b: Seg, varyingThreshold: number): boolean {
  const onPositive = outsideOf(a, b);
  return onPositive !== null && tapersPast(a, b, onPositive, varyingThreshold);
}

/** The outside of a join: which edge it is on, and the vertices the join added along it, in order from
 *  the first segment's end to the second's start. */
export interface JoinRim {
  /** True when the outside is the −n edge. */
  negative: boolean;
  between: number[];
}

/** Emit join `j`, from segment `j` to the next, and say where its outside runs (null going straight on).
 *  `bevel`, where given, decides whether it bevels for its segments' taper in place of the taper of `segs`
 *  it is handed. */
export function emitJoin(
  segs: Seg[], segBaseIdx: number[], j: number, join: Join,
  miterLimit: number,
  varyingThreshold: number,
  verts: number[], idx: number[],
  anchorA: number[], anchorB: number[], anchorT: number[],
  segSrcIdx: number[],
  plA: Uint32Array, plB: Uint32Array, plT: Float32Array,
  inner = -1,
  bevel?: boolean,
): JoinRim | null {
  const a = segs[j];
  const b = segs[(j + 1) % segs.length];
  const aBase = segBaseIdx[j];
  const bBase = segBaseIdx[(j + 1) % segs.length];

  const onPositive = outsideOf(a, b);
  if (onPositive === null) return null;                          // straight on, no wedge

  const aOuterEnd = onPositive ? aBase + 3 : aBase + 2;
  const bOuterStart = onPositive ? bBase + 1 : bBase + 0;

  // The corner of join `j` is the start of segment `j+1` (which is the END of
  // segment `j` — they share the same polyline point). For the wraparound join
  // on a closed polyline, j+1 wraps to segment 0 whose start is the closer
  // segment's endpoint, which is polyline point 0.
  const nextSeg = (j + 1) % segs.length;
  // The corner anchor is the start of the next segment (shared endpoint).
  // For a closed path's final join, nextSeg wraps to 0, whose start is
  // polyline point 0 — correct.
  const cornerSrc = segSrcIdx[nextSeg];
  const cornerA = plA[cornerSrc];
  const cornerB = plB[cornerSrc];
  const cornerT = plT[cornerSrc];
  const forceBevelForVarying = bevel ?? tapersPast(a, b, onPositive, varyingThreshold);

  const beveled = (): JoinRim => {
    emitBevel(a, aOuterEnd, bOuterStart, onPositive, verts, idx, anchorA, anchorB, anchorT, cornerA, cornerB, cornerT, inner);
    return { negative: onPositive, between: [] };
  };
  if (join === 'bevel' || forceBevelForVarying) return beveled();

  if (join === 'miter') {
    const apex = miterApex(a, b, onPositive);
    if (!apex) return beveled();
    if (miterTooLong(a, b, apex, onPositive, miterLimit)) return beveled();
    // A miter join's outer face is a kite quadrilateral with vertices
    // (R1, apex, R0, J) — covered by TWO triangles. The bevel inner half
    // (R1, R0, J) fills the area between the joint corner and the diagonal
    // hypotenuse R0-R1; the outer extension (R1, apex, R0) fills from the
    // hypotenuse to the apex point. Without the bevel half, an "inverted
    // triangle" gap opens at every miter corner.
    const apexIdx = verts.length / 2;
    verts.push(apex[0], apex[1]);
    anchorA.push(cornerA); anchorB.push(cornerB); anchorT.push(cornerT);
    const jIdx = inner >= 0 ? inner : cornerVertex(a, verts, anchorA, anchorB, anchorT, cornerA, cornerB, cornerT);
    if (onPositive) {
      idx.push(aOuterEnd, apexIdx, bOuterStart);
      idx.push(aOuterEnd, bOuterStart, jIdx);
    } else {
      idx.push(aOuterEnd, bOuterStart, apexIdx);
      idx.push(aOuterEnd, jIdx, bOuterStart);
    }
    return { negative: onPositive, between: [apexIdx] };
  }

  const between = emitRoundJoin(a, b, aOuterEnd, bOuterStart, onPositive, verts, idx, anchorA, anchorB, anchorT, cornerA, cornerB, cornerT, inner);
  return { negative: onPositive, between };
}

/** `s`'s edge on the +n side (`side` 1) or the −n side (−1), from its start to its end: where its widths put it,
 *  whatever an inner join later moved its corners to. */
function edgeOf(s: Seg, side: 1 | -1): [number, number, number, number] {
  const atA = side * (side > 0 ? s.posA : s.negA), atB = side * (side > 0 ? s.posB : s.negB);
  return [s.ax + s.nxUnit * atA, s.ay + s.nyUnit * atA, s.bx + s.nxUnit * atB, s.by + s.nyUnit * atB];
}

/**
 * The tip of the miter joining `a` into `b`, where their outer edges (the −n ones when `negative`) meet extended
 * past the corner: `a`'s forward from its end, `b`'s backward from its start. A tapered edge is extended along
 * itself, not along its segment. Null where they do not meet that way, ahead of both, so the join bevels: parallel
 * edges, or a width that jumps across the corner far enough to put the crossing behind one of them.
 */
function miterApex(a: Seg, b: Seg, negative: boolean): [number, number] | null {
  const side = negative ? -1 : 1;
  const [a0x, a0y, a1x, a1y] = edgeOf(a, side);
  const [b0x, b0y, b1x, b1y] = edgeOf(b, side);
  const adx = a1x - a0x, ady = a1y - a0y;
  const bdx = b0x - b1x, bdy = b0y - b1y;
  const denom = adx * bdy - ady * bdx;
  if (Math.abs(denom) < 1e-9 * Math.hypot(adx, ady) * Math.hypot(bdx, bdy)) return null;
  const ex = b0x - a1x, ey = b0y - a1y;
  // How far along each edge, in its own lengths, the crossing lies past the corner.
  const t = (ex * bdy - ey * bdx) / denom;
  const u = (ex * ady - ey * adx) / denom;
  if (t < -MITER_ROUNDING || u < -MITER_ROUNDING) return null;
  return [a1x + t * adx, a1y + t * ady];
}

/** How far behind the corner, in edge lengths, a miter tip may land from rounding alone. */
const MITER_ROUNDING = 1e-9;

/**
 * Whether the miter of the join of `a` into `b`, its tip at `apex` on the outer edges (the −n ones when
 * `negative`), runs past `miterLimit`: its length, from where the inner edges meet to the tip, as SVG measures it,
 * against the wider of the two segments' widths at the corner. The inner edges are read where the widths put them,
 * as the outer are, so tip and corner lie on the same lines; they meet whichever way the path runs, and an edge
 * offset across the path measures as any other.
 */
function miterTooLong(a: Seg, b: Seg, apex: [number, number], negative: boolean, miterLimit: number): boolean {
  // The inner edges are the +n ones when the outer are −n.
  const side = negative ? 1 : -1;
  const [a0x, a0y, a1x, a1y] = edgeOf(a, side);
  const [b0x, b0y, b1x, b1y] = edgeOf(b, side);
  const inner = lineLineIntersect(a1x, a1y, a1x - a0x, a1y - a0y, b0x, b0y, b0x - b1x, b0y - b1y);
  if (!inner) return true;
  const width = Math.max(a.posB + a.negB, b.posA + b.negA);
  return pastMiterLimit(Math.hypot(apex[0] - inner[0], apex[1] - inner[1]), width, miterLimit);
}

/** Whether a miter `length` long on a stroke `width` wide bevels under `miterLimit`. */
export function pastMiterLimit(length: number, width: number, miterLimit: number): boolean {
  return length > miterLimit * width;
}

const ROUND_STEP_RAD = 10 * DEG_TO_RAD;   // ~10° per fan triangle

/**
 * A round join's wedge: an arc about the joint from `a`'s outer edge to `b`'s, its radius running from the one to
 * the other, fanned from the joint, about which an arc of any two radii is star-shaped. Where the inner corners were
 * moved onto `inner`, two triangles fill between it and the joint. Each end's direction is its segment's outer
 * normal, so an edge at the joint itself (a radius of 0) still turns the arc through the whole join. Returns the
 * arc's own vertices, in order.
 */
function emitRoundJoin(
  a: Seg, b: Seg, aOuterEnd: number, bOuterStart: number, onPositive: boolean,
  verts: number[], idx: number[],
  anchorA: number[], anchorB: number[], anchorT: number[],
  cornerA: number, cornerB: number, cornerT: number,
  inner: number,
): number[] {
  const cx = a.bx, cy = a.by;
  const jIdx = cornerVertex(a, verts, anchorA, anchorB, anchorT, cornerA, cornerB, cornerT);
  // The outside is the −n edge when `onPositive`; each radius is that edge's distance from the joint.
  const side = onPositive ? -1 : 1;
  const r0 = onPositive ? a.negB : a.posB, r1 = onPositive ? b.negA : b.posA;
  const startAngle = Math.atan2(side * a.nyUnit, side * a.nxUnit);
  const endAngle = Math.atan2(side * b.nyUnit, side * b.nxUnit);
  // Turning toward +n the outside sweeps counterclockwise (positive), else clockwise.
  let sweep = endAngle - startAngle;
  if (onPositive && sweep < 0) sweep += 2 * Math.PI;
  else if (!onPositive && sweep > 0) sweep -= 2 * Math.PI;

  const steps = Math.max(1, Math.ceil(Math.abs(sweep) / ROUND_STEP_RAD));
  const stepAngle = sweep / steps;
  // Wound as the segments' quads are (positive area).
  const tri = (p: number, q: number, r: number) => {
    if (onPositive) idx.push(p, q, r);
    else idx.push(p, r, q);
  };

  const arc: number[] = [];
  let prevIdx = aOuterEnd;
  for (let i = 1; i < steps; i++) {
    const ang = startAngle + i * stepAngle;
    const r = r0 + ((r1 - r0) * i) / steps;
    verts.push(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    const newIdx = verts.length / 2 - 1;
    anchorA.push(cornerA); anchorB.push(cornerB); anchorT.push(cornerT);
    tri(jIdx, prevIdx, newIdx);
    arc.push(newIdx);
    prevIdx = newIdx;
  }
  tri(jIdx, prevIdx, bOuterStart);
  if (inner >= 0) {
    tri(inner, aOuterEnd, jIdx);
    tri(inner, jIdx, bOuterStart);
  }
  return arc;
}

function emitBevel(
  a: Seg, aOuterEnd: number, bOuterStart: number, onPositive: boolean,
  verts: number[], idx: number[],
  anchorA: number[], anchorB: number[], anchorT: number[],
  cornerA: number, cornerB: number, cornerT: number,
  inner: number,
): void {
  const jIdx = inner >= 0 ? inner : cornerVertex(a, verts, anchorA, anchorB, anchorT, cornerA, cornerB, cornerT);
  if (onPositive) idx.push(aOuterEnd, bOuterStart, jIdx);
  else            idx.push(aOuterEnd, jIdx, bOuterStart);
}

/** A fresh vertex at the joint, `a`'s end. */
function cornerVertex(
  a: Seg, verts: number[], anchorA: number[], anchorB: number[], anchorT: number[],
  cornerA: number, cornerB: number, cornerT: number,
): number {
  const at = verts.length / 2;
  verts.push(a.bx, a.by);
  anchorA.push(cornerA); anchorB.push(cornerB); anchorT.push(cornerT);
  return at;
}

/**
 * Solve for the intersection of line A (point ap, direction ad) with line B
 * (point bp, direction bd). Returns null if parallel or near-parallel.
 */
function lineLineIntersect(
  apx: number, apy: number, adx: number, ady: number,
  bpx: number, bpy: number, bdx: number, bdy: number,
): [number, number] | null {
  const denom = adx * bdy - ady * bdx;
  if (Math.abs(denom) < 1e-9 * Math.hypot(adx, ady) * Math.hypot(bdx, bdy)) return null;
  const t = ((bpx - apx) * bdy - (bpy - apy) * bdx) / denom;
  return [apx + t * adx, apy + t * ady];
}
