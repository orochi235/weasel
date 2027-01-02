import type { Point as Vec2 } from '@weasel-js/geom';

/** A label's box, turned `rotation` radians in the route's frame. */
export interface LabelSize {
  width: number;
  height: number;
  rotation?: number;
}

/** Projects the label box onto a unit direction in the route's frame. */
export function extentAlong(direction: Vec2, size: LabelSize): number {
  const rotation = size.rotation ?? 0;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const { x, y } = direction;
  return Math.abs(x * cos + y * sin) * size.width + Math.abs(y * cos - x * sin) * size.height;
}

export function labelExtents(size: LabelSize): { width: number; height: number } {
  return { width: extentAlong({ x: 1, y: 0 }, size), height: extentAlong({ x: 0, y: 1 }, size) };
}
