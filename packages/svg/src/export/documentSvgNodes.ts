/**
 * A whole document as `SvgNode`s, or a selection of it, written with the scene vocabulary (`wzs`) so
 * `svgNodesToKitDrafts` reopens it as the scene it was: every node carries its scene id as its element id,
 * each page's content is a group clipped to the page, and what SVG has no word for rides on the elements.
 */
import { documentOf, type NodeId, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import type { ExportScene } from '@weasel-js/export';
import { sceneSvgNodes, type SceneNode, type SceneSvgWalk } from './sceneSvgWalk';
import { SCENE_ROLES, withSceneMeta } from '../meta/sceneMeta';
import { frameAttrs, minSizeAttrs, generatorAttrs, nodeMarksAttrs } from '../meta/sceneMetaNode';
import { cornerAttrs } from '../meta/sceneMetaCorners';
import { fieldAttrs, groupBoxAttrs, NODE_LOSSES, sayNodeLosses, sayPageLosses } from '../meta/sceneMetaFields';
import { effectAttrs } from '../meta/sceneMetaEffect';
import type { SvgKitLeafData } from './fromKit';
import { paintsGroupBox } from './kitLeaf';
import type { SvgNode } from '../types';

/** Options for {@link documentSvgNodes}. */
export interface DocumentSvgNodesOptions {
  /** Write these nodes, and what is under them, in this order, instead of the whole document. Each is written once,
   *  one under another of them where that one holds it. */
  roots?: readonly string[];
  /** Painters asked before the registered ones (`registerNodeShape`), the first that claims a node drawing it. */
  painters?: readonly NodeShapeEntry<unknown, RectPose>[];
  /** Hears what a painter drew that SVG cannot hold, once per kind, and what of a node reopening the file would not
   *  give back, once each. Without it each kind a painter drew is said once with `console.warn`. */
  onWarn?: (message: string) => void;
}

type Doc = ReturnType<typeof documentOf<ExportScene>>;

/** The tops of `scene`'s document in paint order: each root by layer, the page run by what it holds, so each
 *  page is written as its own group. */
function documentTops(scene: Doc): string[] {
  return scene.layers.flatMap((l) => scene.roots.filter((id) => scene.get(id)?.layer === l.id))
    .flatMap((id) => (scene.get(id)?.pageRun === undefined ? [id] : scene.childrenOf(id)));
}

/** `roots` once each, less any under another of them, which writes it. */
function topRoots(scene: Doc, roots: readonly string[]): string[] {
  const given = new Set(roots);
  const isUnder = (id: string): boolean => {
    for (let at = scene.get(id as NodeId)?.parent; at; at = scene.get(at)?.parent) if (given.has(at)) return true;
    return false;
  };
  return [...given].filter((id) => !isUnder(id));
}

/** The attributes a node's own element carries: its name and lock, and what its data holds that SVG cannot. */
function nodeAttrs(node: SceneNode | undefined, registry: Doc['registry']): Record<string, string> {
  if (!node) return {};
  const data = (node.data ?? {}) as SvgKitLeafData;
  // One object for every node written, each part added only where it holds something: this runs per node.
  const attrs: Record<string, string> = {};
  if (data.label !== undefined || node.locked) Object.assign(attrs, nodeMarksAttrs({ ...(data.label !== undefined ? { label: data.label } : {}), ...(node.locked ? { locked: true } : {}) }));
  if (data.generator !== undefined && (data.path || data.shape !== undefined)) Object.assign(attrs, generatorAttrs(data.generator));
  if (data.path?.kind === 'polygon') Object.assign(attrs, cornerAttrs(data.path));
  Object.assign(attrs, fieldAttrs(node, registry));
  if (data.minSize) Object.assign(attrs, minSizeAttrs(data.minSize));
  if (data.text != null) Object.assign(attrs, frameAttrs(data));
  return attrs;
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
  const { registry } = scene;
  const said = new Set<string>();
  const warn = (message: string): void => {
    if (said.has(message)) return;
    said.add(message);
    opts.onWarn?.(message);
  };
  let layer: string | undefined;
  /** The attributes of the node `id`, what of it no attribute holds being said. */
  const attrsOf = (id: string): Record<string, string> => {
    const node = nodeOf(id);
    if (node) {
      sayNodeLosses(node, registry, warn);
      if (layer !== undefined && node.layer !== layer) warn(NODE_LOSSES.layers);
      layer ??= node.layer;
    }
    return nodeAttrs(node, registry);
  };
  const walk: SceneSvgWalk = {
    ...(opts.painters ? { painters: opts.painters } : {}),
    ...(opts.onWarn ? { onWarn: opts.onWarn } : {}),
    roots: opts.roots ? topRoots(scene, opts.roots) : documentTops(scene),
    marks: {
      stamp: (id, written) => ({ ...withSceneMeta(written, attrsOf(id)), id }),
      group: (id, g, worldPoseOf) => {
        const node = nodeOf(id);
        if (node?.page !== undefined) {
          sayPageLosses(node, node.parent ? nodeOf(node.parent) : undefined, warn);
          return withSceneMeta(g, { role: SCENE_ROLES.page, 'page-id': (node.page as { id?: string }).id ?? id });
        }
        const data = node?.data as SvgKitLeafData | undefined;
        const box = node ? groupBoxAttrs(
          worldPoseOf(node), scene.childrenOf(node.id).map((c) => worldPoseOf(nodeOf(c)!)), paintsGroupBox(data) || (node.clip !== undefined && !node.clipFromPose),
        ) : {};
        return { ...withSceneMeta(g, { ...attrsOf(id), ...box }), id };
      },
      mark: (_id, g) => withSceneMeta(g, { role: SCENE_ROLES.mark }),
      effect: (node, g) => withSceneMeta(g, effectAttrs({
        effect: (node.data as { pathEffect: never }).pathEffect, dependsOn: Array.isArray(node.dependsOn) ? node.dependsOn.map(String) : [],
      })),
    },
  };
  return sceneSvgNodes(live, walk);
}
