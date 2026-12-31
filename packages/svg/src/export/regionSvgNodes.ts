/**
 * One region of a scene as `SvgNode`s: the nodes whose box meets the region,
 * each written the way the canvas paints it.
 */
import {
  contentRoots, documentOf, drawnBoundsScene, contentBoxes, sceneContentBounds, type ContentBoxes, type NodeShapeEntry,
  type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { ExportRegion, ExportScene } from '@weasel-js/export';
import type { Rect } from '@weasel-js/geom';
import { sceneSvgNodes, type SceneNode, type SceneSvgReads } from './sceneSvgWalk';
import type { SvgNode } from '../types';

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

function drawsCopies(scene: ExportScene): boolean {
  for (const n of scene.nodes.values()) if (n.copiesFromPose) return true;
  return false;
}

function clipsAny(scene: ExportScene): boolean {
  for (const n of scene.nodes.values()) if (n.clipFromPose || n.clip) return true;
  return false;
}

const meets = (a: Rect, b: Rect): boolean =>
  Math.min(a.x + a.width, b.x + b.width) >= Math.max(a.x, b.x)
  && Math.min(a.y + a.height, b.y + b.height) >= Math.max(a.y, b.y);

/**
 * The `SvgNode`s of everything in `region`, in paint order: every node on a
 * visible content layer whose drawn box, or the box it covers with every copy
 * drawn of it or of anything under it, meets the region, with what is under it. A
 * node a consumer painter claims (one of `opts.painters`, else one registered
 * with `registerNodeShape`) is written from that painter's paths, a node that
 * derives its path (a connector) is drawn along that path, and anything else
 * is written by `svgLeafFromKit`.
 */
export function regionSvgNodes(live: ExportScene, region: ExportRegion, opts: RegionSvgNodesOptions = {}): SvgNode[] {
  const scene = documentOf(live);
  // The page run and pages frame what is on them; an export writes that content, cut to the frames, and not the frames.
  const tops = contentRoots(scene);
  // Measured as drawn — turned, stroked, a group reaching as far as its members — as the raster formats clip,
  // by the painters the walk draws with.
  let boxes: ContentBoxes | undefined;
  const copying = drawsCopies(scene);
  const clipping = clipsAny(scene);
  const reaches = (node: SceneNode, { worldPoseOf, shapes, layerDraws }: SceneSvgReads): boolean => {
    boxes ??= contentBoxes(
      { ...drawnBoundsScene(scene as never), shapes, layers: scene.layers.map((l) => ({ ...l, visible: layerDraws(l.id) })) },
      (id) => { const n = scene.get(id as never); return n && worldPoseOf(n); },
    );
    const { boxOf, childrenBoxOf, ownBoxOf } = boxes;
    const box = boxOf(node.id as NodeId);
    if (box === null || meets(box, region)) return box !== null;
    if (!copying) return false;
    // A copy that a container above, or one under the node, draws can land in the region though the node does not.
    const meetsWith = (clips: boolean): boolean => {
      const all = sceneContentBounds(scene as never, (id) => (id === node.id ? box : boxOf(id)), (n) => worldPoseOf(n as SceneNode) as never, {
        of: [node.id as NodeId], layerDraws, childrenBoxOf, ownBoxOf, clips,
      });
      return all !== null && meets(all, region);
    };
    // Clips only take away, and cutting to them boxes each mark again: most nodes out of the region are out of it whole.
    return meetsWith(false) && (!clipping || meetsWith(true));
  };
  // The walk asks of a node again for every copy it writes it in, and the answer counts all of them.
  const answers = new Map<string, boolean>();
  return sceneSvgNodes(live, {
    ...opts,
    roots: scene.layers.flatMap((l) => tops.filter((id) => scene.get(id)?.layer === l.id)),
    clipRoots: true,
    include(node, reads) {
      let answer = answers.get(node.id);
      if (answer === undefined) answers.set(node.id, answer = reaches(node, reads));
      return answer;
    },
  });
}
