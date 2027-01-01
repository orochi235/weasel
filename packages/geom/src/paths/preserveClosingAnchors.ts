import { forEachSegment, pathCommandCoordCount, PATH_C, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import type { Point } from './cubicMath';

/** Which output axes a map leaves any extent on. */
export interface KeptAxes { x: boolean; y: boolean }

/** Keep a distinct closing-curve endpoint from folding onto the opening anchor after mapping. The endpoint moves one
 *  step along an axis in `kept`, so a collapsed axis stays flat; with both collapsed it folds. */
export function preserveClosingAnchors(
  source: PolygonPath, coords: Float32Array, origin?: Point, kept: KeptAxes = { x: true, y: true },
): Float32Array {
  const ox = origin?.x ?? 0, oy = origin?.y ?? 0;
  let first = -1, end = -1;
  forEachSegment(source.commands, source.coords, (cmd, ci, _x, _y, _i, opens) => {
    if (cmd === PATH_Z) {
      if (end < 0) return;
      const x = first < 0 ? 0 : coords[first], y = first < 0 ? 0 : coords[first + 1];
      const closing = end;
      end = -1;
      if (coords[closing] + ox !== x + ox || coords[closing + 1] + oy !== y + oy) return;
      const dx = source.coords[closing] - (first < 0 ? 0 : source.coords[first]);
      const dy = source.coords[closing + 1] - (first < 0 ? 0 : source.coords[first + 1]);
      if (dx === 0 && dy === 0) return;
      if (kept.x && (dx !== 0 || !kept.y)) stepFloat(coords, closing, (dx || dy) > 0, ox);
      else if (kept.y) stepFloat(coords, closing + 1, (dy || dx) > 0, oy);
      return;
    }
    if (cmd === PATH_M) first = ci;
    // A drawing command after Z opens at the previous contour's start.
    if (opens || cmd === PATH_M) end = -1;
    end = cmd === PATH_C || cmd === PATH_Q ? ci + pathCommandCoordCount(cmd) - 2 : -1;
  }, { x: 0, y: 0 });
  return coords;
}

function stepFloat(coords: Float32Array, i: number, up: boolean, origin: number): void {
  const bits = new Uint32Array(coords.buffer, coords.byteOffset, coords.length);
  const value = coords[i];
  if (value === 0) bits[i] = up ? 1 : 0x80000001;
  else bits[i] += (value > 0) === up ? 1 : -1;
  const world = value + origin;
  if (coords[i] + origin === world) {
    // Near local zero, a float32 step can disappear when the origin is added back.
    coords[i] = value + (up ? 1 : -1) * Number.EPSILON * Math.abs(world);
  }
}
