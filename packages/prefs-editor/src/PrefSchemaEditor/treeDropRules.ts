/** What the structure tree takes where: the rules a drag into it is held to. */
import type { TreeDragEffect } from '@weasel-js/ui';
import {
  childrenOf, fitsUnder, type LinkRule, moveProblem, nodeAt, type SchemaNode, type SchemaRoot, schemaTarget, topLevelAllows, withinDepth,
} from '@weasel-js/prefs/edit';
import type { PaletteDrag } from './Palette';
import { treeTakesNew } from './previewDrop';

/** Whether a tree of its own shape takes `nodes` set down under the node at `parentPath`, as a Bundles tree holds its kinds to their levels. */
export type ShapeRule = (parentPath: string | null, nodes: readonly SchemaNode[]) => boolean;

/** The drop rules of a tree over `schema`: what a link sets down, how deep groups nest, whether a group under the root is a page, and what `fits` where. */
export function treeDropRulesFor(schema: SchemaRoot, links: LinkRule, maxDepth: number | undefined, pageless: boolean, fits?: ShapeRule) {
  const nodesFor = (ids: readonly string[]): SchemaNode[] => ids.map((id) => nodeAt(schema, id)!);
  /** Whether a drag of the nodes at `ids` with `effect` has anything to set down. */
  const canLand = (ids: readonly string[], effect: TreeDragEffect): boolean =>
    effect !== 'link' || ids.every((id) => links.can(schema, id));
  /** What a drag would set down: the nodes themselves, or aliases of them. */
  const landing = (ids: readonly string[], effect: TreeDragEffect): SchemaNode[] =>
    effect === 'link' ? ids.map((id) => links.of(schema, id)) : nodesFor(ids);
  /** Whether the nodes at `ids`, which the schema holds, may be dropped under tree row `parentId`. */
  const takes = (ids: readonly string[], parentId: string | null): boolean => {
    if (!withinDepth(parentId, nodesFor(ids), maxDepth)) return false;
    if (fits && !fits(parentId, nodesFor(ids))) return false;
    const top = topLevelAllows(schema, ids, parentId, pageless);
    if (top !== undefined) return top;
    const parent = nodeAt(schema, parentId)!;
    return !!childrenOf(parent) && ids.every((id) => fitsUnder(parent, nodeAt(schema, id)!));
  };
  /** Whether `node`, which the schema does not hold, may be set down under tree row `parentId`. */
  const takesNew = (node: SchemaNode, parentId: string | null): boolean =>
    treeTakesNew(schema, node, parentId, maxDepth, pageless) && (!fits || fits(parentId, [node]));
  /** Whether the nodes at `ids` may move to tree row `index` under `parentId`, last where unset, as `moveNodes` would take it. */
  const movable = (ids: readonly string[], parentId: string | null, index: number | undefined): boolean =>
    moveProblem(schema, ids, schemaTarget(schema, parentId, index ?? Number.POSITIVE_INFINITY, pageless)) === null;
  /** Whether a drag lands under tree row `parentId`: one of the tree's own rows at `ids`, else the palette's `held`.
   *  `index` is the tree row the drop lands at, among `parentId`'s, last where unset. */
  const takesDrag = (ids: readonly string[], parentId: string | null, effect: TreeDragEffect, held: PaletteDrag | null, index?: number): boolean => {
    if (ids.length === 0) {
      if (held === null) return false;
      return held.from === undefined ? takesNew(held.node, parentId) : takes(held.from, parentId) && movable(held.from, parentId, index);
    }
    if (effect === 'link') return canLand(ids, effect) && landing(ids, effect).every((node) => takesNew(node, parentId));
    return takes(ids, parentId) && (effect !== 'move' || movable(ids, parentId, index));
  };
  return { canLand, landing, takesDrag, takesNew };
}
