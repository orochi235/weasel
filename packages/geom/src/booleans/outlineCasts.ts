/** What a line cast square through an outline crosses, by exact curves: the winding either side of it. */

import type { PathFillRule } from '../path';
import type { Point } from '../paths/cubicMath';
import { type Contour, type Seg, derivSeg, evalSeg, sideCoeffs, signChanges } from './contourSegments';
import { COMPUTED } from './rounding';
import { lerp } from '../scalar';

/** One operand's segments, each with its box, for casting lines through. */
export interface OutlineSet {
  segs: Seg[];
  boxes: Float64Array;
  fillRule: PathFillRule;
}

export function outlineSet(contours: readonly Contour[], fillRule: PathFillRule): OutlineSet {
  const segs = contours.flat();
  const boxes = new Float64Array(segs.length * 4);
  segs.forEach((s, i) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of s) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    boxes[i * 4] = x0; boxes[i * 4 + 1] = y0; boxes[i * 4 + 2] = x1; boxes[i * 4 + 3] = y1;
  });
  return { segs, boxes, fillRule };
}

export const fills = (winding: number, rule: PathFillRule): boolean =>
  (rule === 'evenodd' ? (winding & 1) !== 0 : winding !== 0);

/** A point on an outline and the unit normal to its left there. */
export interface Station { at: Point; normal: Point }

/** Where along a piece to stand, middle first: a cubic's one cusp can sit at any one of them, where it has no tangent. */
const STANDS = [0.5, 0.25, 0.75];

/** A place to cast from on `seg` between `t0` and `t1`, or null when it has no direction there. */
export function standOn(seg: Seg, t0: number, t1: number): Station | null {
  let reach = 0;
  for (let i = 0; i + 1 < seg.length; i++) reach = Math.max(reach, Math.hypot(seg[i + 1].x - seg[i].x, seg[i + 1].y - seg[i].y));
  for (const u of STANDS) {
    const t = lerp(t0, t1, u);
    const d = derivSeg(seg, t);
    const speed = Math.hypot(d.x, d.y);
    if (speed > reach * 1e-6) return { at: evalSeg(seg, t), normal: { x: -d.y / speed, y: d.x / speed } };
  }
  return null;
}

/** Where a segment crosses the line cast from a station. */
export interface CastHit {
  seg: Seg;
  /** Its parameter there. */
  t: number;
  /** How far along the station's normal, negative on its right. */
  pos: number;
  /** What rounding in doubles can have moved it by. */
  noise: number;
  /** What crossing it, going left, takes off the winding: 1 or -1. */
  step: number;
}

/** Where `set` crosses the line square to the outline at `from`, anywhere to its left and within `back` to its right. */
export function castHits(from: Station, set: OutlineSet, back: number): CastHit[] {
  const { at: m, normal: n } = from;
  const { segs, boxes } = set;
  const ax = Math.abs(n.x), ay = Math.abs(n.y);
  const far = Math.max(Math.abs(m.x), Math.abs(m.y));
  const out: CastHit[] = [];
  for (let i = 0; i < segs.length; i++) {
    const x0 = boxes[i * 4], y0 = boxes[i * 4 + 1], x1 = boxes[i * 4 + 2], y1 = boxes[i * 4 + 3];
    const hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, cx = x0 + hx - m.x, cy = y0 + hy - m.y;
    const noise = COMPUTED * Math.max(far, -x0, x1, -y0, y1);
    if (Math.abs(n.x * cy - n.y * cx) > ax * hy + ay * hx + noise) continue;
    if (n.x * cx + n.y * cy + ax * hx + ay * hy < -back - noise) continue;
    const seg = segs[i];
    for (const c of signChanges(sideCoeffs(seg, m, n), true)) {
      const p = evalSeg(seg, c.t);
      const pos = (p.x - m.x) * n.x + (p.y - m.y) * n.y;
      if (pos >= -back - noise) out.push({ seg, t: c.t, pos, noise, step: c.after > 0 ? 1 : -1 });
    }
  }
  return out;
}
