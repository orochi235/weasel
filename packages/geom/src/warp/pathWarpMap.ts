import type { PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { boxWarpMap, type PathWarp } from './pathWarp';
import { pinWarpMap } from './pinWarp';
import { warpPath } from './warpPath';

/** Where any `warp`, laid over `source`, sends each point of the plane: `boxWarpMap`'s map, or for a pin warp
 *  `pinWarpMap`'s, whose pins pull through `source`'s fill. */
export function pathWarpMap(warp: PathWarp, source: PolygonPath): (p: Point) => Point {
  return warp.kind === 'pin' ? pinWarpMap(source, warp.pins) : boxWarpMap(warp, source);
}

/** `source`'s drawn outline, its corner specs expanded, warped by `warp` and
 *  refitted within `tolerance` (`warpPath`). */
export function applyPathWarp(source: PolygonPath, warp: PathWarp, tolerance = 0.5): PolygonPath {
  return warpPath(source, pathWarpMap(warp, source), { tolerance, expandCorners: true });
}
