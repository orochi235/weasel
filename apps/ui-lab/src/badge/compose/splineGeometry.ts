import { clamp } from '@weasel-js/geom';
import { WHEEL_LINE_PX } from '@weasel-js/ui-input';
import type { SplineAnchor, SplineMode } from './splineAnchors';

export interface Point { x: number; y: number }

/** A line through `(ox, oy)` along the unit vector `(nx, ny)`. */
export interface Axis { nx: number; ny: number; ox: number; oy: number }

/** The editor's radial extent, in viewBox units. */
const MAX_RADIUS = 71;
/** The closest a dragged anchor may come to a neighbor along the curve. */
const NEIGHBOR_GAP = 0.005;

/** The stroke an anchor dot is outlined with, in viewBox units. */
export const DOT_STROKE = 0.7;

/** The radius an anchor dot of weight `w` is drawn at, a held one at a fixed size. */
export const dotRadius = (w: number, active = false): number => (active ? 2.6 : 1.5 + w * 0.7);

const toHalf = (v: number): number => Math.round(v * 2) / 2;

/** The editor's view box in each mode, with room for the rings, the rays and their labels. */
export function viewBoxOf(mode: SplineMode): { x: number; y: number; width: number; height: number } {
  return mode === 'octant' ? { x: -8, y: -80, width: 90, height: 90 } : { x: -8, y: -82, width: 90, height: 92 };
}

/** The font size of an anchor's readout, in viewBox units. */
export const ANCHOR_LABEL_SIZE = 2.8;
/** How far a readout sits from its dot's center. */
const LABEL_GAP = 2.5;
/** A readout character's width as a share of its font size, at the widest a digit runs in a proportional face. */
const LABEL_CHAR = 0.6;

/** Where the readout `text` of the dot at `at` sits: to the dot's right, or to its left where it would run past the view box. */
export function anchorLabelAt(mode: SplineMode, at: Point, text: string): { x: number; y: number; anchor: 'start' | 'end' } {
  const box = viewBoxOf(mode);
  const fits = at.x + LABEL_GAP + text.length * ANCHOR_LABEL_SIZE * LABEL_CHAR <= box.x + box.width;
  return { x: fits ? at.x + LABEL_GAP : at.x - LABEL_GAP, y: at.y - 1.5, anchor: fits ? 'start' : 'end' };
}

/** The angle the curve's far end sits at: the diagonal for an octant, the next cardinal for a quadrant. */
export function maxAngle(mode: SplineMode): number {
  return mode === 'octant' ? Math.PI / 4 : Math.PI / 2;
}

/** An octant's anchors sit at θ = arcsin(s) / 2, so s = sin(2θ); a quadrant's are linear in θ. */
export function sToTheta(mode: SplineMode, s: number): number {
  return mode === 'octant' ? Math.asin(clamp(s, 0, 1)) / 2 : clamp(s, 0, 1) * (Math.PI / 2);
}

export function thetaToS(mode: SplineMode, theta: number): number {
  return mode === 'octant' ? Math.sin(2 * clamp(theta, 0, Math.PI / 4)) : clamp(theta / (Math.PI / 2), 0, 1);
}

/** Where radius `r` at curve position `s` lands in the editor, whose y axis points down. */
export function polarPoint(mode: SplineMode, s: number, r: number): Point {
  const theta = sToTheta(mode, s);
  return { x: r * Math.cos(theta), y: -r * Math.sin(theta) };
}

/** The curve at `steps` even steps in θ, as the base draws its outline. */
export function sampleCurve(mode: SplineMode, evalAtS: (s: number) => number, steps = 192): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = thetaToS(mode, (i / steps) * maxAngle(mode));
    return polarPoint(mode, s, evalAtS(s));
  });
}

/**
 * The curve position and radius of the point of the editor's sector nearest an editor point: the point itself inside
 * the sector, and outside it the nearer of its two rays' closest points, the center for a point behind both.
 */
export function pointToPolar(mode: SplineMode, point: Point): { s: number; r: number } {
  const theta = Math.atan2(-point.y, point.x);
  const end = maxAngle(mode);
  if (theta >= 0 && theta <= end) return { s: thetaToS(mode, theta), r: clamp(Math.hypot(point.x, point.y), 0, MAX_RADIUS) };
  const onRay = (angle: number) => {
    const along = Math.max(0, point.x * Math.cos(angle) - point.y * Math.sin(angle));
    return { angle, along, d: Math.hypot(point.x - along * Math.cos(angle), point.y + along * Math.sin(angle)) };
  };
  const first = onRay(0);
  const last = onRay(end);
  const near = first.d <= last.d ? first : last;
  return { s: thetaToS(mode, near.angle), r: clamp(near.along, 0, MAX_RADIUS) };
}

/** Where an alt-click at `point` would insert an anchor. */
export function insertionAt(mode: SplineMode, point: Point): { s: number; r: number } {
  const { s, r } = pointToPolar(mode, point);
  return { s, r: toHalf(r) };
}

/** An end anchor dragged to `point`: it stays on its ray, so only its radius follows. */
export function dragEnd(mode: SplineMode, end: 'first' | 'last', point: Point, w: number): SplineAnchor {
  const theta = end === 'first' ? 0 : maxAngle(mode);
  const along = point.x * Math.cos(theta) + -point.y * Math.sin(theta);
  return { s: end === 'first' ? 0 : 1, r: toHalf(clamp(along, 0, MAX_RADIUS)), w };
}

/** The steps a curve position snaps to. */
const S_GRID = 1000;
/** How far a product with the grid may sit off a whole step and still count as on it, for float error. */
const GRID_SLACK = 1e-6;

/**
 * `s` on the thousandth grid and inside `[lo, hi]`, each bound first moved in to the grid, so the snap cannot carry
 * it past one; `null` when no step of the grid lies between them.
 */
export function snapBetween(s: number, lo: number, hi: number): number | null {
  const first = Math.ceil(lo * S_GRID - GRID_SLACK);
  const last = Math.floor(hi * S_GRID + GRID_SLACK);
  if (first > last) return null;
  return clamp(Math.round(s * S_GRID), first, last) / S_GRID;
}

/**
 * Interior anchor `idx` moved to curve position `s`, held between its neighbors so the anchors stay in order; midway
 * between neighbors too close to keep the gap from either.
 */
export function heldS(anchors: readonly SplineAnchor[], idx: number, s: number): number {
  const prev = anchors[idx - 1].s;
  const next = anchors[idx + 1].s;
  return snapBetween(s, prev + NEIGHBOR_GAP, next - NEIGHBOR_GAP) ?? Math.round(((prev + next) / 2) * S_GRID) / S_GRID;
}

/** A radius on the editor's half-unit grid, inside its radial extent. */
export const heldR = (r: number): number => toHalf(clamp(r, 0, MAX_RADIUS));

/** Interior anchor `idx` dragged to `point`, held between its neighbors so the anchors stay in order. */
export function dragInterior(mode: SplineMode, anchors: readonly SplineAnchor[], idx: number, point: Point): SplineAnchor {
  const { s, r } = pointToPolar(mode, point);
  return { s: heldS(anchors, idx, s), r: toHalf(r), w: anchors[idx].w };
}

export function projectOntoAxis(axis: Axis, point: Point): Point {
  const along = (point.x - axis.ox) * axis.nx + (point.y - axis.oy) * axis.ny;
  return { x: axis.ox + along * axis.nx, y: axis.oy + along * axis.ny };
}

/**
 * The curve's unit tangent about sample `k`, between the nearest samples on either side that differ, so a stretch
 * collapsed to one point (radii of zero) still has the direction the curve leaves it in; `null` where every sample is
 * the same point.
 */
function tangentAt(samples: readonly Point[], k: number): Point | null {
  let lo = Math.max(0, k - 1);
  let hi = Math.min(samples.length - 1, k + 1);
  for (;;) {
    const tx = samples[hi].x - samples[lo].x;
    const ty = samples[hi].y - samples[lo].y;
    const length = Math.hypot(tx, ty);
    if (length > 1e-9) return { x: tx / length, y: ty / length };
    if (lo === 0 && hi === samples.length - 1) return null;
    lo = Math.max(0, lo - 1);
    hi = Math.min(samples.length - 1, hi + 1);
  }
}

/**
 * The line through `point` along the curve's normal at the sample nearest it, pointing away from the curve. It passes
 * through `point` itself, which a B-spline's anchor is off the curve from. A curve drawn as a single point has no
 * normal, and the line runs out along the ray at angle `radial` instead.
 */
export function normalAxisAt(samples: readonly Point[], point: Point, radial: number): Axis {
  let closest = 0;
  let best = Infinity;
  samples.forEach((sample, k) => {
    const d2 = (sample.x - point.x) ** 2 + (sample.y - point.y) ** 2;
    if (d2 < best) {
      best = d2;
      closest = k;
    }
  });
  const t = tangentAt(samples, closest);
  if (!t) return { nx: Math.cos(radial), ny: -Math.sin(radial), ox: point.x, oy: point.y };
  const origin = samples[closest];
  const flip = (point.x - origin.x) * -t.y + (point.y - origin.y) * t.x < 0 ? -1 : 1;
  return { nx: flip * -t.y, ny: flip * t.x, ox: point.x, oy: point.y };
}

/** The px of a pixel-mode wheel's `deltaY` one mouse-wheel notch turns, as Chrome reports it. */
const WHEEL_NOTCH = 100;
/** The px of a line-mode wheel's `deltaY` one notch turns: Firefox counts a mouse notch as three lines. */
const WHEEL_LINE_NOTCH = 3 * WHEEL_LINE_PX;

/**
 * An anchor's weight after the wheel turned `deltaY` px on top of the last event's `carry`: a tenth per notch, up on
 * scroll up, inside zero to three. `deltaMode` is the unit the wheel's source counted in (`WheelEvent.deltaMode`): in
 * lines a notch is three of them, so a mouse's notches count exactly however the browser groups them into events;
 * in pixels it is `WHEEL_NOTCH` of travel, so a trackpad's small deltas add up, a reversal taking back what they
 * added. `carry` is the turn short of a whole notch, signed, for the next event.
 */
export function wheelWeight(w: number, deltaY: number, carry = 0, deltaMode = 0): { w: number; carry: number } {
  const notch = deltaMode === 1 ? WHEEL_LINE_NOTCH : WHEEL_NOTCH;
  const scrolled = deltaY + carry;
  const notches = Math.trunc(scrolled / notch);
  const left = scrolled - notches * notch;
  if (notches === 0) return { w, carry: left };
  return { w: steppedWeight(w, -notches / 10), carry: left };
}

/** A weight moved by `delta`, to the tenth, inside zero to three. */
export const steppedWeight = (w: number, delta: number): number => clamp(Math.round((w + delta) * 10) / 10, 0, 3);
