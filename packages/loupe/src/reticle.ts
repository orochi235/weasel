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
  const a = ratio(Math.abs(ux), o.box.width / 2);
  const b = ratio(Math.abs(uy), o.box.height / 2);
  return 1 / (o.shape === 'square' ? Math.max(a, b) : Math.hypot(a, b));
}

/** `n / d`, with a side of no length reaching nothing but its own line. */
const ratio = (n: number, d: number): number => (n === 0 ? 0 : n / d);

/** Whether a box reaches an ellipse: with the axes scaled so the ellipse is the unit circle, whether the box's nearest
 *  point to its center is within 1. */
function boxMeetsEllipse(box: LoupeRect, ellipse: LoupeRect): boolean {
  const b = centerOf(box);
  const e = centerOf(ellipse);
  const dx = Math.max(0, Math.abs(b.x - e.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(b.y - e.y) - box.height / 2);
  return Math.hypot(ratio(dx, ellipse.width / 2), ratio(dy, ellipse.height / 2)) <= 1;
}

/** Steps of the ellipse test's search, each keeping two thirds of its range: enough that `f` is flat across the rest. */
const SEARCH_STEPS = 60;

/**
 * Whether two ellipses meet. Of one aspect, they do when their centers are no farther apart than their radii reach
 * together. Otherwise by the Perram–Wertheim contact function: `f` is concave over 0..1, and its greatest value is
 * past 1 exactly when the ellipses are apart.
 */
function ellipsesMeet(p: LoupeRect, q: LoupeRect): boolean {
  const a = centerOf(p);
  const b = centerOf(q);
  const [dx, dy] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)];
  const [pw, ph, qw, qh] = [p.width / 2, p.height / 2, q.width / 2, q.height / 2];
  if (pw * qh === qw * ph) {
    const [w, h] = [pw + qw, ph + qh];
    return w === h ? Math.hypot(dx, dy) <= w : Math.hypot(ratio(dx, w), ratio(dy, h)) <= 1;
  }
  const f = (t: number): number =>
    t * (1 - t) * (ratio(dx * dx, (1 - t) * pw * pw + t * qw * qw) + ratio(dy * dy, (1 - t) * ph * ph + t * qh * qh));
  let [lo, hi] = [0, 1];
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const third = (hi - lo) / 3;
    const [l, r] = [f(lo + third), f(hi - third)];
    if (l > 1 || r > 1) return false;
    if (l < r) lo += third;
    else hi -= third;
  }
  return true;
}

/** Whether two outlines overlap as drawn, edges touching included. */
export function outlinesOverlap(a: LoupeOutline, b: LoupeOutline): boolean {
  const [p, q] = [a.box, b.box];
  if (a.shape === 'circle' && b.shape === 'circle') return ellipsesMeet(p, q);
  if (a.shape === 'circle') return boxMeetsEllipse(q, p);
  if (b.shape === 'circle') return boxMeetsEllipse(p, q);
  return p.x <= q.x + q.width && q.x <= p.x + p.width && p.y <= q.y + q.height && q.y <= p.y + p.height;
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
