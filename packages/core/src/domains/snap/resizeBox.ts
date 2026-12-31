import type { ResizeAnchor } from '@weasel-js/routing';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { edgeAspect, fixedCornerOf, movedEdges, movingPoint } from 'interactions/gestures/resizeHandles';
import type { SnapResizeBox } from 'interactions/actions/depTypes/snapDep';
import type { SnapProbeAt, SnapSide } from './types';
import type { Point } from '@weasel-js/geom';
import { invert, maxOf, minOf, transformPoint, type Affine } from '@weasel-js/geom';

export const EPS = 1e-9;

/** A resize's box with its frame read out, in ctx coordinates. */
export interface ResizeSubject {
  /** In the box's own frame. */
  bounds: Bounds;
  handle: ResizeAnchor;
  at(p: Point): Point;
  /** Where the frame's unit axes point. */
  ex: Point;
  ey: Point;
  inverse: Affine | null;
}

export function resizeSubject(box: SnapResizeBox, handle: ResizeAnchor): ResizeSubject {
  const at = box.toWorld ?? ((p: Point) => p);
  const o = at({ x: 0, y: 0 });
  const ax = at({ x: 1, y: 0 });
  const ay = at({ x: 0, y: 1 });
  const ex = { x: ax.x - o.x, y: ax.y - o.y };
  const ey = { x: ay.x - o.x, y: ay.y - o.y };
  return { bounds: box.bounds, handle, at, ex, ey, inverse: invert([ex.x, ex.y, ey.x, ey.y, 0, 0]) };
}

/** The dragged corner or edge midpoint as `pointer`, and as `box` the dragged
 *  corner or both ends of the dragged edge: the points a drag δ moves by δ. */
export function resizeProbes(s: ResizeSubject): SnapProbeAt[] {
  const { bounds: b, handle } = s;
  const out: SnapProbeAt[] = [{ id: 'pointer', at: s.at(movingPoint(b, handle)), role: 'pointer' }];
  const sides = (pin: ResizeAnchor['x'], lo: number, size: number): number[] =>
    pin === 'min' ? [lo + size] : pin === 'max' ? [lo] : [lo, lo + size];
  const xs = sides(handle.x, b.x, b.width);
  const ys = sides(handle.y, b.y, b.height);
  if (xs.length === 2 && ys.length === 2) return out;
  for (const x of xs) for (const y of ys) out.push({ id: `box.${out.length - 1}`, at: s.at({ x, y }), role: 'box' });
  return out;
}

/** `probes` as an aspect-locked edge drag offers them: the ends of the dragged edge spread sideways as it moves, so
 *  the edge's midpoint, which moves by δ, stands in for them as the `box` probe. Others come back unchanged. */
export function lockedResizeProbes(probes: readonly SnapProbeAt[], s: ResizeSubject): readonly SnapProbeAt[] {
  if (!isEdge(s.handle) || !probes.some((q) => q.role === 'box')) return probes;
  return [...probes.filter((q) => q.role !== 'box'), { id: 'box.0', at: s.at(movingPoint(s.bounds, s.handle)), role: 'box' }];
}

const isEdge = ({ x, y }: ResizeAnchor): boolean => (x === 'free') !== (y === 'free');

/** The direction an edge handle's edge moves along; null for a corner. */
export function edgeAxis(s: ResizeSubject): Point | null {
  const { x, y } = s.handle;
  if ((x === 'free') === (y === 'free')) return null;
  return y === 'free' ? s.ex : s.ey;
}

/** From the fixed corner to the dragged one. */
export function diagonal(s: ResizeSubject): Point {
  const f = s.at(fixedCornerOf(s.bounds, s.handle));
  const m = s.at(movingPoint(s.bounds, s.handle));
  return { x: m.x - f.x, y: m.y - f.y };
}

/** The box in its own frame once the handle has moved by `delta`, before an aspect lock reshapes it. */
function draggedBox(s: ResizeSubject, delta: Point): Bounds {
  const [dx, dy] = s.inverse ? transformPoint(s.inverse, delta.x, delta.y) : [0, 0];
  return movedEdges(s.bounds, s.handle, dx, dy);
}

/** The box in its own frame once the handle has moved by `delta`. With `aspect`, an edge drag also scales the
 *  free axis about the start box's center, as the resize it snaps does (`edgeAspect`). */
function movedBox(s: ResizeSubject, delta: Point, aspect: boolean): Bounds {
  const b = draggedBox(s, delta);
  return aspect ? edgeAspect(b, s.bounds, s.handle) : b;
}

/** The box's corners in ctx coordinates once the handle has moved by `delta`. */
function cornersAt(s: ResizeSubject, delta: Point, aspect = false): Point[] {
  const b = movedBox(s, delta, aspect);
  return [
    s.at({ x: b.x, y: b.y }), s.at({ x: b.x + b.width, y: b.y }),
    s.at({ x: b.x, y: b.y + b.height }), s.at({ x: b.x + b.width, y: b.y + b.height }),
  ];
}

/** The box's axis-aligned extent once the handle has moved by `delta`, aspect-locked with `aspect`. */
export function resizedBox(s: ResizeSubject, delta: Point, aspect = false): Bounds {
  const corners = cornersAt(s, delta, aspect);
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const x = minOf(xs);
  const y = minOf(ys);
  return { x, y, width: maxOf(xs) - x, height: maxOf(ys) - y };
}

const near = (a: number, b: number, scale: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, scale);

/** The sides of {@link resizedBox} a drag at `delta` moves, and how fast, aspect-locked with `aspect`. A
 *  side moves with the corners at its extreme; where two of them tie and move
 *  apart, as a turned box's do at a kink of its extent, it is left out. */
export function resizeSides(s: ResizeSubject, delta: Point, aspect = false): SnapSide[] {
  const now = cornersAt(s, delta, aspect);
  const stepX = rateStep(s, delta, { x: 1, y: 0 }, aspect);
  const stepY = rateStep(s, delta, { x: 0, y: 1 }, aspect);
  const out: SnapSide[] = [];
  for (const axis of ['x', 'y'] as const) {
    const vs = now.map((c) => c[axis]);
    const span = maxOf(vs) - minOf(vs);
    for (const side of ['min', 'max'] as const) {
      const edge = side === 'min' ? minOf(vs) : maxOf(vs);
      const rates = now.flatMap((c, i) => (near(c[axis], edge, span)
        ? [{ x: (stepX.corners[i]![axis] - c[axis]) / stepX.t, y: (stepY.corners[i]![axis] - c[axis]) / stepY.t }]
        : []));
      const rate = rates[0];
      // No corner reads as on the edge only when the box is no longer finite.
      if (!rate) continue;
      const size = Math.hypot(rate.x, rate.y);
      if (size < EPS || rates.some((r) => !near(r.x, rate.x, size) || !near(r.y, rate.y, size))) continue;
      out.push({ axis, side, rate });
    }
  }
  return out;
}

/** The corners a step of `t` along `dir` from `delta` puts the box's at, for reading their rate. They are affine in
 *  the drag, so a unit step reads it exactly; under an aspect lock they kink where the dragged extent passes zero, so
 *  the step goes whichever way stays on `delta`'s side of the flip. */
function rateStep(s: ResizeSubject, delta: Point, dir: Point, aspect: boolean): { corners: Point[]; t: number } {
  const at = (t: number) => ({ x: delta.x + dir.x * t, y: delta.y + dir.y * t });
  if (!aspect || !isEdge(s.handle)) return { corners: cornersAt(s, at(1), aspect), t: 1 };
  const extent = (d: Point) => {
    const b = draggedBox(s, d);
    return s.handle.x === 'free' ? b.height : b.width;
  };
  const side = Math.sign(extent(delta));
  const t = [1, -1, 1e-6, -1e-6].find((k) => Math.sign(extent(at(k))) === side) ?? 1;
  return { corners: cornersAt(s, at(t), aspect), t };
}
