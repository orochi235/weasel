import type { LoupePoint, LoupeRect } from './geometry';

/** The outline a lens, or the reticle marking what it shows, is drawn in: the ellipse its box holds, or the box. */
export type LoupeShape = 'circle' | 'square';

/** A box and the shape drawn in it: a lens body, a reticle, or a disc a leader runs from. */
export interface LoupeOutline {
  box: LoupeRect;
  shape: LoupeShape;
}

/** The middle of `box`. */
export function centerOf(box: LoupeRect): LoupePoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A `width` by `height` box centered on `at`. */
export function boxAround(at: LoupePoint, width: number, height: number): LoupeRect {
  return { x: at.x - width / 2, y: at.y - height / 2, width, height };
}

/**
 * The patch a lens of box `lens` shows at `factor`, centered on `at`: what a reticle marks, so the reticle covers
 * exactly what the lens magnifies.
 */
export function patchAt(lens: LoupeRect, factor: number, at: LoupePoint): LoupeRect {
  return boxAround(at, lens.width / factor, lens.height / factor);
}

/** How far from its center `o`'s rim lies along the unit direction `(ux, uy)`. */
export function rimReach(o: LoupeOutline, ux: number, uy: number): number {
  const a = Math.abs(ux) / (o.box.width / 2);
  const b = Math.abs(uy) / (o.box.height / 2);
  return 1 / (o.shape === 'square' ? Math.max(a, b) : Math.hypot(a, b));
}

function inEllipse(box: LoupeRect, p: LoupePoint): boolean {
  const c = centerOf(box);
  return ((p.x - c.x) / (box.width / 2)) ** 2 + ((p.y - c.y) / (box.height / 2)) ** 2 <= 1;
}

/** Points around an ellipse: enough that two ellipses crossing by more than a sliver meet at one of them. */
const RIM_SAMPLES = 64;

/** Whether some point of `a`'s ellipse lies in `b`'s: its center or a sample of its rim. */
function ellipseReaches(a: LoupeRect, b: LoupeRect): boolean {
  const c = centerOf(a);
  if (inEllipse(b, c)) return true;
  for (let i = 0; i < RIM_SAMPLES; i++) {
    const t = (2 * Math.PI * i) / RIM_SAMPLES;
    if (inEllipse(b, { x: c.x + (Math.cos(t) * a.width) / 2, y: c.y + (Math.sin(t) * a.height) / 2 })) return true;
  }
  return false;
}

/** Whether two outlines overlap, edges touching included. Two boxes are compared as boxes, anything else as
 *  ellipses. */
export function outlinesOverlap(a: LoupeOutline, b: LoupeOutline): boolean {
  const [p, q] = [a.box, b.box];
  if (a.shape === 'square' && b.shape === 'square')
    return p.x <= q.x + q.width && q.x <= p.x + p.width && p.y <= q.y + q.height && q.y <= p.y + p.height;
  return ellipseReaches(p, q) || ellipseReaches(q, p);
}

/**
 * The leader joining a lens to the reticle of what it shows: the segment between the centers of `from` and `to`,
 * trimmed to each one's rim. `null` while the two overlap, when there is no gap for it to cross.
 */
export function leaderBetween(
  from: LoupeOutline,
  to: LoupeOutline,
): { from: LoupePoint; to: LoupePoint } | null {
  const a = centerOf(from.box);
  const b = centerOf(to.box);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return null;
  const [ux, uy] = [dx / distance, dy / distance];
  const k = rimReach(from, ux, uy);
  const j = rimReach(to, ux, uy);
  if (distance <= k + j || outlinesOverlap(from, to)) return null;
  return { from: { x: a.x + ux * k, y: a.y + uy * k }, to: { x: b.x - ux * j, y: b.y - uy * j } };
}
