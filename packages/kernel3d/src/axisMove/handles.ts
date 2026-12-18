/**
 * The handles an axis move is pressed on: one arrow per world axis, out of the
 * selection's center, drawn in screen space at a fixed length on screen
 * whatever the camera's distance.
 */

import type { ChromeColorRole } from '@weasel-js/core';
import { polygonContainsPoint, pointSegmentDistance, type Point } from '@weasel-js/geom';
import { add, dot, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraBasis, unitUpFor } from '../camera';
import { projectPoint, type Viewport3d } from '../project';
import { subjectOf } from '../snap/probes3d';
import { inWorld, type World3d } from '../world';

/** A world axis an axis move runs along. */
export type WorldAxis = 'x' | 'y' | 'z';

/** The three, in the order handles are drawn and hit. */
export const WORLD_AXES: readonly WorldAxis[] = ['x', 'y', 'z'];

/** The unit direction of each world axis. */
export const AXIS_DIRECTIONS: Readonly<Record<WorldAxis, Vec3>> = {
  x: { x: 1, y: 0, z: 0 },
  y: { x: 0, y: 1, z: 0 },
  z: { x: 0, y: 0, z: 1 },
};

/** The chrome role each axis is drawn in: red, green and blue for x, y and z under no theme. */
export const AXIS_COLORS: Readonly<Record<WorldAxis, ChromeColorRole>> = {
  x: { token: '--wzl-canvas-axis-x', fallback: '#e5484d' },
  y: { token: '--wzl-canvas-axis-y', fallback: '#46a758' },
  z: { token: '--wzl-canvas-axis-z', fallback: '#3e7bf6' },
};

/** One axis's arrow, in the screen space of the viewport it was laid out in. */
export interface AxisHandle {
  axis: WorldAxis;
  /** The shaft, from the selection's center to the base of the head. */
  from: Point;
  to: Point;
  /** The head: its tip, then the two corners of its base. */
  head: readonly [Point, Point, Point];
  /** What to draw it in, under no theme. {@link AXIS_COLORS} has the role a theme colors, which
   *  `resolveChromeColor` answers from a host's own record. */
  color: string;
}

/** How the handles are laid out. */
export interface AxisHandleOptions {
  /** Each arrow's length on screen, head included, in px, as it would be
   *  seen side-on: one pointing toward the camera draws shorter. Default 80. */
  lengthPx?: number;
  /** The head's length, in px. Default 14. */
  headPx?: number;
  /** The axes given handles. Default all three. */
  axes?: readonly WorldAxis[];
}

/** An arrow drawn shorter than this points too nearly at the camera to drag along, and gets no handle. */
const MIN_SCREEN_PX = 12;
/** The share of an arrow's world length stepped along its axis to read how long it draws. */
const STEP = 1e-3;

/**
 * The selection's axis handles in `viewport`: none when nothing in `ids` is
 * in the scene or its middle is clipped, and none for an axis that points too nearly at the camera,
 * or whose arrow does not project.
 */
export function axisHandles<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  ids: readonly string[],
  viewport: Viewport3d,
  opts: AxisHandleOptions = {},
): AxisHandle[] {
  const subject = subjectOf(world, ids, unitUpFor(world.up));
  if (!subject) return [];
  const vp = inWorld(world, viewport);
  const center = scale(add(subject.box.min, subject.box.max), 0.5);
  const from = projectPoint(center, vp);
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  const depth = dot(sub(center, eye), forward);
  // projectPoint clips only at the near plane.
  if (!from || !(depth <= vp.camera.far)) return [];
  const lengthPx = opts.lengthPx ?? 80;
  const headPx = Math.min(opts.headPx ?? 14, lengthPx / 2);
  // A short step's screen rate, so the arrow is foreshortened as at its base rather than swollen by its tip's depth.
  const step = (STEP * lengthPx * Math.max(0, depth) * 2 * Math.tan(vp.camera.fov / 2)) / Math.max(1, vp.height);
  const out: AxisHandle[] = [];
  for (const axis of opts.axes ?? WORLD_AXES) {
    const near = projectPoint(add(center, scale(AXIS_DIRECTIONS[axis], step)), vp);
    if (!near) continue;
    const seen = Math.hypot(near.x - from.x, near.y - from.y) / STEP;
    const length = Math.min(lengthPx, seen);
    if (!(length >= MIN_SCREEN_PX)) continue;
    const ux = (near.x - from.x) / (seen * STEP);
    const uy = (near.y - from.y) / (seen * STEP);
    const tip = { x: from.x + ux * length, y: from.y + uy * length };
    const head = Math.min(headPx, length / 2);
    const base = { x: tip.x - ux * head, y: tip.y - uy * head };
    const half = head * 0.4;
    out.push({
      axis,
      from,
      to: base,
      head: [tip, { x: base.x - uy * half, y: base.y + ux * half }, { x: base.x + uy * half, y: base.y - ux * half }],
      color: AXIS_COLORS[axis].fallback,
    });
  }
  return out;
}

/** The handle under `point`, within `hitPx` of its shaft or head: the nearest
 *  when several are, or null for none. */
export function axisHandleAt(handles: readonly AxisHandle[], point: Point, hitPx = 6): AxisHandle | null {
  let best: AxisHandle | null = null;
  let bestD = hitPx;
  for (const h of handles) {
    const [tip, b1, b2] = h.head;
    const onHead = polygonContainsPoint([tip.x, tip.y, b1.x, b1.y, b2.x, b2.y], point.x, point.y);
    const d = onHead ? 0 : Math.min(
      pointSegmentDistance(point.x, point.y, h.from.x, h.from.y, tip.x, tip.y),
      pointSegmentDistance(point.x, point.y, tip.x, tip.y, b1.x, b1.y),
      pointSegmentDistance(point.x, point.y, b1.x, b1.y, b2.x, b2.y),
      pointSegmentDistance(point.x, point.y, b2.x, b2.y, tip.x, tip.y),
    );
    if (d <= bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}
