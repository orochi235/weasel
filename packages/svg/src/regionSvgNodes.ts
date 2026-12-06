/**
 * One region of a scene as `SvgNode`s: the nodes whose box meets the region,
 * each written the way the canvas paints it.
 */
import {
  contentRoots,
  documentOf,
  drawnAabbOf,
  drawnBoundsScene,
  type DrawnBoundsScene,
  type NodeShapeEntry,
  type NodeId,
  type RectPose,
} from '@weasel-js/core';
import type { ExportRegion, ExportScene } from '@weasel-js/export';
import type { Rect } from '@weasel-js/geom';
import { sceneSvgNodes } from './sceneSvgWalk';
import type { SvgNode } from './types';

/** Options for {@link regionSvgNodes}. */
export interface RegionSvgNodesOptions {
  /** Painters asked before the registered ones (`registerNodeShape`), the
   *  first that claims a node drawing it: for a kind the scene draws with a
   *  painter it may not have registered. */
  painters?: readonly NodeShapeEntry<unknown, RectPose>[];
  /** Hears what a painter drew that SVG cannot hold, once per kind. Without
   *  it each kind is said once with `console.warn`. */
  onWarn?: (message: string) => void;
}

const meets = (a: Rect, b: Rect): boolean =>
  Math.min(a.x + a.width, b.x + b.width) >= Math.max(a.x, b.x)
  && Math.min(a.y + a.height, b.y + b.height) >= Math.max(a.y, b.y);

/**
 * The `SvgNode`s of everything in `region`, in paint order: every node on a
 * visible content layer whose drawn box meets the region, with what is under it. A
 * node a consumer painter claims (one of `opts.painters`, else one registered
 * with `registerNodeShape`) is written from that painter's paths, a node that
 * derives its path (a connector) is drawn along that path, and anything else
 * is written by `svgLeafFromKit`.
 */
export function regionSvgNodes(live: ExportScene, region: ExportRegion, opts: RegionSvgNodesOptions = {}): SvgNode[] {
  const scene = documentOf(live);
  // The page run and pages frame what is on them; an export writes that content, not the frames.
  const tops = contentRoots(scene);
  // Measured as drawn — turned, stroked, a group reaching as far as its members — as the raster formats clip,
  // by the painters the walk draws with.
  let drawn: DrawnBoundsScene | undefined;
  return sceneSvgNodes(live, {
    ...opts,
    roots: scene.layers.flatMap((l) => tops.filter((id) => scene.get(id)?.layer === l.id)),
    include(node, worldPoseOf, shapes) {
      drawn ??= { ...drawnBoundsScene(scene as never), shapes };
      const worldPose = (id: NodeId) => { const n = scene.get(id as never); return n && worldPoseOf(n); };
      return meets(drawnAabbOf(drawn, node.id as NodeId, worldPoseOf(node), { worldPoseOf: worldPose }), region);
    },
  });
}
