/**
 * What a warp works on: the selection's path leaves, a selected group standing
 * for every path inside it, and its text, which converts to outlines when a
 * warp begins on it. A fresh warp is laid over the box around both.
 */
import type { ActionDeps } from '@weasel-js/routing';
import { unionRects } from '@weasel-js/geom';
import type { WarpRect } from '@weasel-js/geom/warp';
import { drawnAabbOf, type NodeId, type PathNode, pathNodesOf, shownNodeOf, type AnyScene } from '@weasel-js/core';
import { type CreateOutlinesAdapter } from '../outlines/createOutlines';
import { leavesOf } from '../shared/scenePaths';

type WarpScene = AnyScene;

/** The selection's warpable leaves. */
export interface WarpLeaves {
  paths: PathNode[];
  /** Text leaves, which a warp converts before it begins; empty without an outlines adapter. */
  texts: NodeId[];
}

/** The path and text leaves under `ids`. `shapeOf` stands in a node's
 *  in-flight pose and data, as `pathNodesOf` takes it. */
export function warpLeavesOf(
  scene: WarpScene,
  ids: readonly string[],
  outlines: Pick<CreateOutlinesAdapter, 'getOutline'> | undefined,
  shapeOf?: (id: string) => { pose: unknown; data: unknown } | undefined,
): WarpLeaves {
  const leaves = leavesOf(scene, ids);
  return {
    paths: pathNodesOf(scene, leaves, shapeOf),
    texts: outlines ? leaves.filter((id) => outlines.getOutline(id) !== undefined) : [],
  };
}

/** {@link warpLeavesOf} the selection in `deps`. Reads `createOutlinesAdapter`,
 *  which an action calling it must declare. */
export function selectedWarpLeaves(deps: ActionDeps | undefined): WarpLeaves {
  const scene = deps?.scene as WarpScene | undefined;
  if (!scene) return { paths: [], texts: [] };
  return warpLeavesOf(scene, deps?.operands?.get() ?? [], deps?.createOutlinesAdapter);
}

/** The selection's path leaves alone, for an action that never meets text. `asStored` lists the nodes to read as the
 *  document holds them: those a drag is previewing, whose shown pose is the drag's own. */
export function selectedWarpPaths(deps: ActionDeps | undefined, asStored?: ReadonlySet<string>): PathNode[] {
  const scene = deps?.scene as WarpScene | undefined;
  if (!scene) return [];
  const shapeOf = (id: string) => (asStored?.has(id) ? scene.get(id as NodeId) : undefined);
  return warpLeavesOf(scene, deps?.operands?.get() ?? [], undefined, shapeOf).paths;
}

/** The box around `a` and `b`, either of which may be missing. */
export function unionBox(a: WarpRect | null, b: WarpRect | null): WarpRect | null {
  return a && b ? unionRects([a, b]) : a ?? b;
}

/** The drawn box around the text nodes `texts`. */
export function textsBox(scene: WarpScene, texts: readonly NodeId[]): WarpRect | null {
  let box: WarpRect | null = null;
  for (const id of texts) {
    const node = shownNodeOf(scene, id);
    if (node) box = unionBox(box, drawnAabbOf(scene, id, node.pose));
  }
  return box;
}
