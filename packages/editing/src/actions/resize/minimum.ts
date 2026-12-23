import { minSizeOf, type MinSize } from '@weasel-js/core';
import type { NodeId, Scene, Bounds } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import { isTurned } from './boxFrame';

/** One of a written node's own extents: the least it may be, and how much each
 *  axis of the box grows with it, 0 for an axis that does not change it. */
interface OwnFloor {
  readonly min: number;
  readonly x: number;
  readonly y: number;
}

/** What a resize may not go under. */
export interface ResizeMinimum {
  /** The smallest the box may be asked for. */
  readonly box: MinSize;
  /** Each written node with a minimum of its own. */
  readonly nodes: readonly { readonly id: NodeId; readonly width: OwnFloor; readonly height: OwnFloor }[];
}

/**
 * The smallest the resized box may go, from each written node's
 * `data.minSize`: a lone target's own, or, for a box several share, the box
 * at which the first of them reaches its own. A turned member is held on
 * both axes by the larger of its two ratios, since the box's axes are not
 * its own. `null` when nothing written has a minimum.
 */
export function boxMinimum(
  scene: Scene<unknown, string, unknown>,
  writeIds: readonly NodeId[],
  leafBounds: readonly Bounds[],
  startWorlds: ReadonlyMap<NodeId, unknown>,
  box: Bounds,
  sharedBox: boolean,
  geometryOf: (id: NodeId) => PoseDescriptor<unknown>,
): ResizeMinimum | null {
  if (!sharedBox) {
    const id = writeIds[0];
    const min = id === undefined ? null : minSizeOf(scene.get(id)?.data);
    if (!min) return null;
    return { box: min, nodes: [{ id, width: { min: min.width, x: 1, y: 0 }, height: { min: min.height, x: 0, y: 1 } }] };
  }
  let sx = 0;
  let sy = 0;
  const nodes: ResizeMinimum['nodes'][number][] = [];
  writeIds.forEach((id, i) => {
    const min = minSizeOf(scene.get(id)?.data);
    const leaf = leafBounds[i];
    if (!min || !leaf) return;
    // A member stored flipped is held by its size, as a lone one is.
    const width = Math.abs(leaf.width);
    const height = Math.abs(leaf.height);
    const rx = width !== 0 ? min.width / width : 0;
    const ry = height !== 0 ? min.height / height : 0;
    const g = geometryOf(id);
    const start = startWorlds.get(id);
    const turned = isTurned(g, start);
    sx = Math.max(sx, turned ? Math.max(rx, ry) : rx);
    sy = Math.max(sy, turned ? Math.max(rx, ry) : ry);
    const rotation = g.getRotation?.(start) ?? 0;
    const along = Math.abs(Math.cos(rotation)) > 1e-9;
    const across = Math.abs(Math.sin(rotation)) > 1e-9;
    const floor = (least: number, own: number, x: boolean, y: boolean): OwnFloor =>
      own === 0 ? { min: 0, x: 0, y: 0 } : { min: least, x: x ? box.width / own : 0, y: y ? box.height / own : 0 };
    nodes.push({ id, width: floor(min.width, width, along, across), height: floor(min.height, height, across, along) });
  });
  if (sx === 0 && sy === 0) return null;
  return { box: { width: sx * box.width, height: sy * box.height }, nodes };
}

/** How far the box has to grow on each axis for every node to meet its own
 *  minimum, going by its landed size, and how many fall short; `null` when none
 *  does. An extent no axis in `changes` reaches is one the resize leaves alone. */
export function shortfall(
  nodes: ResizeMinimum['nodes'],
  sizeOf: (id: NodeId) => Bounds | undefined,
  changes: { x: boolean; y: boolean },
): { x: number; y: number; nodes: number } | null {
  let x = 0;
  let y = 0;
  let short = 0;
  for (const { id, width, height } of nodes) {
    const size = sizeOf(id);
    if (!size) continue;
    let falls = false;
    for (const [floor, own] of [[width, size.width], [height, size.height]] as const) {
      const gap = floor.min - Math.abs(own);
      const byX = changes.x ? gap * floor.x : 0;
      const byY = changes.y ? gap * floor.y : 0;
      if (!(gap > 1e-9 * floor.min) || (byX === 0 && byY === 0)) continue;
      falls = true;
      x = Math.max(x, byX);
      y = Math.max(y, byY);
    }
    if (falls) short++;
  }
  return short === 0 ? null : { x, y, nodes: short };
}
