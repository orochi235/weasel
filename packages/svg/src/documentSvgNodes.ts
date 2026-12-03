/**
 * A whole document as `SvgNode`s, or a selection of it, written with the scene vocabulary (`wzs`) so
 * `svgNodesToKitDrafts` reopens it as the scene it was: every node carries its scene id as its element id,
 * each page's content is a group clipped to the page, and what SVG has no word for rides on the elements.
 */
import { documentOf, type NodeId, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import type { ExportScene } from '@weasel-js/export';
import { sceneSvgNodes, type SceneNode, type SceneSvgWalk } from './sceneSvgWalk';
import { SCENE_ROLES, withSceneMeta } from './sceneMeta';
import { frameAttrs, generatorAttrs, nodeMarksAttrs } from './sceneMetaNode';
import { cornerAttrs } from './sceneMetaCorners';
import { effectAttrs } from './sceneMetaEffect';
import type { SvgKitLeafData } from './fromKit';
import type { SvgNode } from './types';

/** Options for {@link documentSvgNodes}. */
export interface DocumentSvgNodesOptions {
  /** Write these nodes, and what is under them, in this order, instead of the whole document. */
  roots?: readonly string[];
  /** Painters asked before the registered ones (`registerNodeShape`), the first that claims a node drawing it. */
  painters?: readonly NodeShapeEntry<unknown, RectPose>[];
  /** Hears what a painter drew that SVG cannot hold, once per kind. Without it each kind is said once with
   *  `console.warn`. */
  onWarn?: (message: string) => void;
}

type Doc = ReturnType<typeof documentOf<ExportScene>>;

/** The tops of `scene`'s document in paint order: each root by layer, the page run by what it holds, so each
 *  page is written as its own group. */
function documentTops(scene: Doc): string[] {
  return scene.layers.flatMap((l) => scene.roots.filter((id) => scene.get(id)?.layer === l.id))
    .flatMap((id) => (scene.get(id)?.pageRun === undefined ? [id] : scene.childrenOf(id)));
}

/** The attributes a node's own element carries: its name and lock, and what its data holds that SVG cannot. */
function nodeAttrs(node: SceneNode | undefined): Record<string, string> {
  if (!node) return {};
  const data = (node.data ?? {}) as SvgKitLeafData;
  return {
    ...nodeMarksAttrs({ ...(data.label !== undefined ? { label: data.label } : {}), ...(node.locked ? { locked: true } : {}) }),
    ...generatorAttrs(data.generator),
    ...cornerAttrs(data.path),
    ...(data.text != null ? frameAttrs(data) : {}),
  };
}

/**
 * Every node on a shown content layer of `scene`'s document as `SvgNode`s, in paint order, as the canvas
 * draws it: a page as a group clipped to the page, marked `wzs:role="page"` with its id as `wzs:page-id`;
 * a group as a `<g>` and a mark as `svgNodesFromKit` writes it; a node that derives its path along that path,
 * a path effect as a group of what it shows that names the effect and its sources. Each node's element
 * carries its scene id as `id` and what the scene vocabulary says of it. With `roots`, only those nodes and
 * what is under them, a hidden one left out still.
 */
export function documentSvgNodes(live: ExportScene, opts: DocumentSvgNodesOptions = {}): SvgNode[] {
  const scene = documentOf(live);
  const nodeOf = (id: string) => scene.get(id as NodeId);
  const walk: SceneSvgWalk = {
    ...(opts.painters ? { painters: opts.painters } : {}),
    ...(opts.onWarn ? { onWarn: opts.onWarn } : {}),
    roots: opts.roots ?? documentTops(scene),
    marks: {
      stamp: (id, written) => ({ ...withSceneMeta(written, nodeAttrs(nodeOf(id))), id }),
      group: (id, g) => {
        const node = nodeOf(id);
        if (node?.page !== undefined) {
          return withSceneMeta(g, { role: SCENE_ROLES.page, 'page-id': (node.page as { id?: string }).id ?? id });
        }
        return { ...withSceneMeta(g, nodeAttrs(node)), id };
      },
      mark: (_id, g) => withSceneMeta(g, { role: SCENE_ROLES.mark }),
      effect: (node, g) => withSceneMeta(g, effectAttrs({
        effect: (node.data as { pathEffect: never }).pathEffect, dependsOn: Array.isArray(node.dependsOn) ? node.dependsOn.map(String) : [],
      })),
    },
  };
  return sceneSvgNodes(live, walk);
}
