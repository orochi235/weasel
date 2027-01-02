import type { PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { boxWarpMap, type PathWarp } from './pathWarp';
import { pinWarpMap } from './pinWarp';
import { warpPath, type WarpPathOptions } from './warpPath';

/** Where any `warp`, laid over `source`, sends each point of the plane: `boxWarpMap`'s map, or for a pin warp
 *  `pinWarpMap`'s, whose pins pull through `source`'s fill. Use the same `expandCorners` setting as `warpPath`. */
export function pathWarpMap(warp: PathWarp, source: PolygonPath, opts?: Pick<WarpPathOptions, 'expandCorners'>): (p: Point) => Point {
  return warp.kind === 'pin' ? pinWarpMap(source, warp.pins) : boxWarpMap(warp, source, opts);
}

/** `source`'s drawn outline, its corner specs expanded, warped by `warp` and
 *  refitted within `tolerance` (`warpPath`). */
export function applyPathWarp(source: PolygonPath, warp: PathWarp, tolerance = 0.5): PolygonPath {
  return warpPath(source, pathWarpMap(warp, source, { expandCorners: true }), { tolerance, expandCorners: true });
}
