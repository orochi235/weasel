/**
 * The scene's tree with the nodes a gesture would add laid into it, for what draws a scene or a gesture's preview.
 * The scene itself never holds them, so every other reader passes them by.
 */
import { createPart } from '@weasel-js/registry';
import type { ProposedNode } from '@weasel-js/routing';
import type { Node, NodeId, Scene } from './types';
import { slotIndex } from './treeOrder';

/** Proposed nodes over a scene's tree. */
export interface ProposedTree<TNode> {
  /** The proposed node `id`, or undefined for one the scene holds or nothing proposes. */
  get(id: string): TNode | undefined;
  /** `parent`'s children (`null` for the roots), the proposed ones in their places. */
  childrenOf(parent: string | null): readonly string[];
  /** Whether a proposed node stands somewhere under `id`. */
  holds(id: string): boolean;
  /** The proposed nodes, in the order they were proposed. */
  nodes(): Iterable<TNode>;
}

/** What laying proposed nodes over a scene reads of it. */
type TreeSource<TData, TLayer extends string, TPose> = Pick<Scene<TData, TLayer, TPose>, 'get' | 'childrenOf' | 'roots'>;

/** The node a proposal draws as, kept with the proposal so a painter's memo hits while it stays the same object. */
const nodeOf = createPart(({ index: _index, ...fields }: ProposedNode): object => ({ ...fields, parent: fields.parent ?? null }));

/**
 * `proposed` laid over `scene`, or null when none of it shows. A proposal is left out when the scene holds a node of
 * its id, when one before it has that id, and when its parent is neither in the scene nor an accepted proposal, through
 * the whole chain and whatever order they come in: a proposal under one left out is left out too, and so is a cycle of
 * proposals, which never reaches the scene or a root.
 */
export function proposedTree<TData, TLayer extends string, TPose>(
  scene: TreeSource<TData, TLayer, TPose>,
  proposed: readonly ProposedNode[],
): ProposedTree<Node<TData, TLayer, TPose>> | null {
  type N = Node<TData, TLayer, TPose>;
  if (proposed.length === 0) return null;
  const inScene = (id: string): N | undefined => scene.get(id as NodeId);
  const candidates = new Map<string, ProposedNode>();
  for (const p of proposed) {
    if (!candidates.has(p.id) && inScene(p.id) === undefined) candidates.set(p.id, p);
  }
  const verdicts = new Map<string, boolean>();
  const accepted = (id: string): boolean => {
    const known = verdicts.get(id);
    if (known !== undefined) return known;
    const chain: string[] = [];
    const onChain = new Set<string>();
    let at: string | null = id;
    let verdict = false;
    for (;;) {
      if (at === null || inScene(at) !== undefined) { verdict = true; break; }
      const settled = verdicts.get(at);
      if (settled !== undefined) { verdict = settled; break; }
      const p = candidates.get(at);
      if (p === undefined || onChain.has(at)) break;
      chain.push(at);
      onChain.add(at);
      at = p.parent ?? null;
    }
    for (const link of chain) verdicts.set(link, verdict);
    return verdict;
  };
  const nodes = new Map<string, N>();
  const under = new Map<string | null, ProposedNode[]>();
  for (const p of proposed) {
    if (candidates.get(p.id) !== p || !accepted(p.id)) continue;
    const parent = p.parent ?? null;
    nodes.set(p.id, nodeOf(p) as N);
    const beside = under.get(parent);
    if (beside) beside.push(p);
    else under.set(parent, [p]);
  }
  if (nodes.size === 0) return null;

  const lists = new Map<string | null, readonly string[]>();
  let holders: Set<string> | undefined;
  return {
    get: (id) => nodes.get(id),
    childrenOf(parent) {
      const own: readonly string[] = parent === null ? scene.roots : nodes.has(parent) ? [] : scene.childrenOf(parent as NodeId);
      const adds = under.get(parent);
      if (adds === undefined) return own;
      let list = lists.get(parent);
      if (list === undefined) {
        const merged = [...own];
        for (const p of adds) merged.splice(slotIndex(p.index ?? Infinity, merged.length), 0, p.id);
        lists.set(parent, list = merged);
      }
      return list;
    },
    holds(id) {
      if (holders === undefined) {
        holders = new Set();
        for (const start of under.keys()) {
          let at: string | null = start;
          while (at !== null && !holders.has(at)) {
            holders.add(at);
            at = (nodes.get(at) ?? inScene(at))?.parent ?? null;
          }
        }
      }
      return holders.has(id);
    },
    nodes: () => nodes.values(),
  };
}
