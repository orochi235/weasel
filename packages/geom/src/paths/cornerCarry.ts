/**
 * Carrying corner specs onto a path rebuilt from another: a split, a rejoin,
 * a reversal. Specs are keyed by flat anchor index, so a rewrite that moves
 * anchors must renumber them rather than keep the old array.
 */
import { forEachSegment, pathCommandCoordCount, PATH_C, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { compactCorners, withoutCorners, type CornerSpec } from './cornerSpec';
import { createPart } from '@weasel-js/registry';

/**
 * For each anchor command of `path` (each M, L, C, or Q, as `countPathAnchors`
 * numbers them), its flat anchor index, the numbering `PolygonPath.corners`
 * uses: a closing curve that ends on its subpath's first point folds onto
 * that anchor, as `pathToAnchors` folds it. A subpath a drawing command opens
 * without an `M` starts at the pen, an anchor no command draws and no index
 * numbers; a closing curve folded onto it reads -1.
 */
export const flatAnchorIndices: (path: PolygonPath) => Int32Array = createPart((path: PolygonPath): Int32Array => {
  const { commands, coords } = path;
  const out: number[] = [];
  let flat = 0, first = 0, count = 0;
  let sx = 0, sy = 0, ex = 0, ey = 0, curve = false;
  forEachSegment(commands, coords, (cmd, ci, penX, penY, _i, opensSubpath) => {
    if (opensSubpath && cmd !== PATH_M) { first = -1; sx = penX; sy = penY; count = 1; }
    if (cmd === PATH_Z) {
      if (count > 1 && curve && ex === sx && ey === sy) { out[out.length - 1] = first; flat--; }
      count = 0;
      return;
    }
    const n = pathCommandCoordCount(cmd);
    if (n === undefined) return;
    ex = coords[ci + n - 2]; ey = coords[ci + n - 1];
    curve = cmd === PATH_C || cmd === PATH_Q;
    if (cmd === PATH_M) { first = flat; sx = ex; sy = ey; count = 0; }
    count++;
    out.push(flat++);
  }, { x: 0, y: 0 });
  return Int32Array.from(out);
});

/**
 * `to` with `from`'s corner specs carried across, where `sources[k]` is the
 * anchor command of `from` that anchor command `k` of `to` was drawn from, or
 * -1 for one with no source. Each spec lands once, on the first anchor drawn
 * from its own, and an index two anchors fold onto keeps the first one's; any specs `to` already had are dropped.
 */
export function carryCorners(from: PolygonPath, to: PolygonPath, sources: ArrayLike<number>): PolygonPath {
  const bare = withoutCorners(to);
  const specs = from.corners;
  if (!specs) return bare;
  const fromFlat = flatAnchorIndices(from);
  const toFlat = flatAnchorIndices(to);
  const placed = new Set<number>();
  const next: (CornerSpec | null)[] = [];
  for (let k = 0; k < toFlat.length; k++) {
    const s = sources[k];
    if (s === undefined || s < 0 || s >= fromFlat.length || toFlat[k]! < 0) continue;
    const f = fromFlat[s];
    const spec = specs[f];
    // Two anchors fold onto one index where a closing curve ends on its start: the first one drawn keeps its spec.
    if (!spec || placed.has(f) || next[toFlat[k]]) continue;
    placed.add(f);
    while (next.length < toFlat[k]) next.push(null);
    next[toFlat[k]] = spec;
  }
  const corners = compactCorners(next);
  return corners ? { ...bare, corners } : bare;
}

/** `count` consecutive anchor command indices from `start`: the sources of a
 *  contiguous slice. */
export function anchorRange(start: number, count: number): Int32Array {
  const out = new Int32Array(count);
  for (let i = 0; i < count; i++) out[i] = start + i;
  return out;
}
