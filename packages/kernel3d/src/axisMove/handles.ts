/**
 * The handles an axis move is pressed on: one arrow per world axis, out of the
 * selection's center, drawn in screen space at a fixed length on screen
 * whatever the camera's distance.
 */

import type { ChromeColorRole } from '@weasel-js/core';
import { polygonContainsPoint, pointSegmentDistance, type Point } from '@weasel-js/geom';
import { add, dot, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraBasis, unitUpFor } from '../orbit/camera';
import { projectPoint, type Viewport3d } from '../projection/project';
import { subjectOf } from '../snap/probes3d';
import { inWorld, type World3d } from '../world/world';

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

/** An axis foreshortened below this share of its side-on length points too nearly at the camera to drag along, and
 *  gets no handle: 12 px of the default 80. A share rather than a length, so a compact gizmo keeps its handles. */
const MIN_FORESHORTENING = 12 / 80;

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
  const basis = cameraBasis(vp.camera, vp.up);
  const sight = sub(center, basis.eye);
  const depth = dot(sight, basis.forward);
  // projectPoint clips only at the near plane.
  if (!from || !(depth <= vp.camera.far)) return [];
  const lengthPx = opts.lengthPx ?? 80;
  const headPx = Math.min(opts.headPx ?? 14, lengthPx / 2);
  // How far across and up the center stands for each unit of depth.
  const across = dot(sight, basis.right) / depth;
  const above = dot(sight, basis.up) / depth;
  // An arrow's world length over the center's depth.
  const reach = (lengthPx * 2 * Math.tan(vp.camera.fov / 2)) / (vp.height > 0 ? vp.height : 1);
  const out: AxisHandle[] = [];
  for (const axis of opts.axes ?? WORLD_AXES) {
    const dir = AXIS_DIRECTIONS[axis];
    const away = dot(dir, basis.forward);
    // The screen rate along the axis at the center, over that of an axis side-on there.
    const gx = dot(dir, basis.right) - across * away;
    const gy = above * away - dot(dir, basis.up);
    const seen = Math.hypot(gx, gy);
    if (!(seen >= MIN_FORESHORTENING)) continue;
    // Foreshortened as at its base, so an arrow toward the camera does not swell with its tip's depth; one running away
    // shortens with it, which keeps it short of its vanishing point, where nothing can be dragged to.
    const length = lengthPx * Math.min(1, seen / (1 + reach * Math.max(0, away)));
    const ux = gx / seen;
    const uy = gy / seen;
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

/** How wide an arrow's shaft draws, in screen px. */
export const SHAFT_PX = 2;

/** Distances apart by no more than this, in px, are one distance apart by rounding. */
const SAME_PX = 1e-6;

/** Whether `h`'s head or shaft is painted at `point`. */
function paintedAt(h: AxisHandle, point: Point): boolean {
  const [tip, b1, b2] = h.head;
  if (polygonContainsPoint([tip.x, tip.y, b1.x, b1.y, b2.x, b2.y], point.x, point.y)) return true;
  const dx = tip.x - h.from.x;
  const dy = tip.y - h.from.y;
  const x = point.x - h.from.x;
  const y = point.y - h.from.y;
  const length = Math.hypot(dx, dy);
  const along = x * dx + y * dy;
  return length > 0 && along >= 0 && along <= length * length && Math.abs(x * dy - y * dx) <= length * SHAFT_PX / 2;
}

/** How far `point` is from `h`'s shaft or the outline of its head. */
function distanceTo(h: AxisHandle, point: Point): number {
  const [tip, b1, b2] = h.head;
  return Math.min(
    pointSegmentDistance(point.x, point.y, h.from.x, h.from.y, tip.x, tip.y),
    pointSegmentDistance(point.x, point.y, tip.x, tip.y, b1.x, b1.y),
    pointSegmentDistance(point.x, point.y, b1.x, b1.y, b2.x, b2.y),
    pointSegmentDistance(point.x, point.y, b2.x, b2.y, tip.x, tip.y),
  );
}

/** The handle under `point`: the last drawn of those painted there, or with none, the nearest within `hitPx`, the last
 *  drawn of any as near. Null for none. */
export function axisHandleAt(handles: readonly AxisHandle[], point: Point, hitPx = 6): AxisHandle | null {
  const topmost = [...handles].reverse();
  const painted = topmost.find((h) => paintedAt(h, point));
  if (painted) return painted;
  let best: AxisHandle | null = null;
  let bestD = Infinity;
  for (const h of topmost) {
    const d = distanceTo(h, point);
    if (d <= hitPx && d < bestD - SAME_PX) {
      best = h;
      bestD = d;
    }
  }
  return best;
}
