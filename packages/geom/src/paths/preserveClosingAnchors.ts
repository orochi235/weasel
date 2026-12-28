import { forEachSegment, pathCommandCoordCount, PATH_C, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';

/** Keep a distinct closing-curve endpoint from folding onto the opening anchor after mapping. */
export function preserveClosingAnchors(source: PolygonPath, coords: Float32Array): Float32Array {
  let first = -1, end = -1;
  forEachSegment(source.commands, source.coords, (cmd, ci, _x, _y, _i, opens) => {
    if (cmd === PATH_Z) {
      if (end < 0) return;
      const x = first < 0 ? 0 : coords[first], y = first < 0 ? 0 : coords[first + 1];
      if (coords[end] !== x || coords[end + 1] !== y) return;
      const dx = source.coords[end] - (first < 0 ? 0 : source.coords[first]);
      const dy = source.coords[end + 1] - (first < 0 ? 0 : source.coords[first + 1]);
      if (dx !== 0) stepFloat(coords, end, dx > 0);
      else if (dy !== 0) stepFloat(coords, end + 1, dy > 0);
      end = -1;
      return;
    }
    if (cmd === PATH_M) first = ci;
    // A drawing command after Z opens at the previous contour's start.
    if (opens || cmd === PATH_M) end = -1;
    end = cmd === PATH_C || cmd === PATH_Q ? ci + pathCommandCoordCount(cmd) - 2 : -1;
  }, { x: 0, y: 0 });
  return coords;
}

function stepFloat(coords: Float32Array, i: number, up: boolean): void {
  const bits = new Uint32Array(coords.buffer, coords.byteOffset, coords.length);
  const value = coords[i];
  if (value === 0) bits[i] = up ? 1 : 0x80000001;
  else bits[i] += (value > 0) === up ? 1 : -1;
}
