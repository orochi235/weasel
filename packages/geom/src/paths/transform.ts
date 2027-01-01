/**
 * Path transforms; each returns a new path. Translation is the most common,
 * called every pointermove during a drag.
 *
 * `fitPathToRect` is for the resize interaction: given the path's
 * current AABB and the desired new AABB, scales every coordinate
 * proportionally.
 */

import { rectToRect } from '../affine';
import { forEachSegment, pathCommandCoordCount } from '../commands';
import { boundsOfPath } from './bounds';
import { preserveClosingAnchors } from './preserveClosingAnchors';
import { ORIGIN_THRESHOLD } from './pathOrigin';
import { drawsBeforeMove, transformPath } from './transformPath';
import type { Path, PolygonPath, RectPath } from '../path';

/**
 * Translate a path by (dx, dy). Returns a new instance — the kit's pose
 * model treats poses as immutable to keep React state-update semantics
 * predictable. Polygon coords are copied into a fresh `Float32Array`.
 */
export function translatePath(path: Path, dx: number, dy: number): Path {
  if (path.kind === 'rect') {
    return { kind: 'rect', x: path.x + dx, y: path.y + dy, width: path.width, height: path.height };
  }
  return translatePolygonCopy(path, dx, dy);
}

function translatePolygonCopy(path: PolygonPath, dx: number, dy: number): PolygonPath {
  const o = path.origin;
  if (o) return { ...path, coords: path.coords.slice(), origin: { x: o.x + dx, y: o.y + dy } };
  // Its implicit start at (0, 0) moves only with an origin.
  if (drawsBeforeMove(path.commands)) return transformPath(path, [1, 0, 0, 1, dx, dy]) as PolygonPath;
  const next = new Float32Array(path.coords.length);
  const { commands, coords } = path;
  let reach = 0;
  forEachSegment(commands, coords, (cmd, ci) => {
    for (let k = 0, len = pathCommandCoordCount(cmd) ?? 0; k < len; k += 2) {
      const x = coords[ci + k] + dx, y = coords[ci + k + 1] + dy;
      next[ci + k] = x;
      next[ci + k + 1] = y;
      reach = Math.max(reach, Math.abs(x), Math.abs(y));
    }
  }, { x: 0, y: 0 });
  // Past the threshold the float32 copy has lost the fraction; pick an origin as transformPath does.
  if (reach >= ORIGIN_THRESHOLD) return transformPath(path, [1, 0, 0, 1, dx, dy]) as PolygonPath;
  return { ...path, coords: preserveClosingAnchors(path, next) };
}

/**
 * Scale and translate a path's coords so its current AABB maps onto `target`. Resize
 * interactions use this to make a polygon follow a corner-handle drag.
 *
 * A degenerate source axis (zero width or height) has no ratio to scale by,
 * so `rectToRect` translates that axis instead — a zero scale is not
 * invertible and would discard what is left on it. Under a stretch that is not
 * uniform, a polygon's corners become the curves the stretch makes of them
 * (`expandCorners`), so its drawn bounds land on `target`.
 */
export function fitPathToRect(path: Path, target: RectPath): Path {
  if (path.kind === 'rect') {
    return {
      kind: 'rect', x: target.x, y: target.y,
      width: path.width === 0 ? 0 : target.width,
      height: path.height === 0 ? 0 : target.height,
    };
  }
  return scalePolygon(path, target);
}

function scalePolygon(path: PolygonPath, dst: RectPath): PolygonPath {
  const { origin, ...local } = path;
  // Mapped from the coords' own frame onto `dst`, so a far origin's translation is never cancelled in world space.
  const src = boundsOfPath(local);
  const m = rectToRect(src.x, src.y, src.width, src.height, dst.x, dst.y, dst.width, dst.height);
  // src/dst are axis-aligned, so the polygon stays a polygon after this pure scale+translate.
  // A stretch draws corners as it stretches them, so the result's drawn bounds are `dst`.
  return transformPath(origin ? { ...local, origin: { x: 0, y: 0 } } : path, m, { expandCorners: true }) as PolygonPath;
}
