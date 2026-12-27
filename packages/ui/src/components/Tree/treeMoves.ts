import { isNoopDrop, nudgeGap } from '@weasel-js/ui-input';
import { minOf } from '@weasel-js/geom';
import type { TreeDropTarget } from '../../dropTarget';
import type { TreeNode } from './Tree';

/** Each node's parent id; `null` at the top level. */
export function parentsOf(nodes: readonly TreeNode[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const walk = (list: readonly TreeNode[], parent: string | null) => {
    for (const n of list) {
      out.set(n.id, parent);
      if (n.children) walk(n.children, n.id);
    }
  };
  walk(nodes, null);
  return out;
}

/** The node with `id`, wherever it sits, shown or folded away. */
export function nodeById(nodes: readonly TreeNode[], id: string): TreeNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = n.children && nodeById(n.children, id);
    if (hit) return hit;
  }
  return undefined;
}

export function siblingsOf(nodes: readonly TreeNode[], parentId: string | null): readonly TreeNode[] {
  if (parentId === null) return nodes;
  const find = (list: readonly TreeNode[]): readonly TreeNode[] | undefined => {
    for (const n of list) {
      if (n.id === parentId) return n.children ?? [];
      const hit = n.children && find(n.children);
      if (hit) return hit;
    }
    return undefined;
  };
  return find(nodes) ?? [];
}

function treeOrder(nodes: readonly TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (list: readonly TreeNode[]) => { for (const n of list) { out.push(n); if (n.children) walk(n.children); } };
  walk(nodes);
  return out;
}

/** Whether `node` stays where it is, by drag and by key: a disabled node moves no more than an immovable one. */
export const staysPut = (node: TreeNode | undefined): boolean => !!node && (!!node.disabled || !!node.immovable);

function hasAncestorIn(parents: Map<string, string | null>, id: string, set: ReadonlySet<string>): boolean {
  for (let p = parents.get(id) ?? null; p !== null; p = parents.get(p) ?? null) if (set.has(p)) return true;
  return false;
}

/** What a drag from `id` carries: the selection in tree order if `id` is in it, else `id` alone. A node travels
 *  with a selected ancestor that travels rather than on its own, and a disabled or immovable one stays behind. */
export function draggedIdsFor(nodes: readonly TreeNode[], selected: ReadonlySet<string>, id: string): string[] {
  return selected.has(id) ? travelersOf(nodes, selected) : [id];
}

/** What a keyboard move from `id` carries: the selection's travelers where one of them is `id` or holds it, else `id`
 *  alone. Where those travelers do not share a parent, only the one that is `id` or holds it moves. */
export function nudgedIdsFor(nodes: readonly TreeNode[], selected: ReadonlySet<string>, id: string): string[] {
  const parents = parentsOf(nodes);
  const travelers = travelersOf(nodes, selected);
  const holder = travelers.find((x) => x === id || hasAncestorIn(parents, id, new Set([x])));
  if (holder === undefined) return [id];
  return travelers.every((x) => parents.get(x) === parents.get(holder)) ? travelers : [holder];
}

function travelersOf(nodes: readonly TreeNode[], among: ReadonlySet<string>): string[] {
  const parents = parentsOf(nodes);
  const travels = new Set(treeOrder(nodes).filter((n) => among.has(n.id) && !staysPut(n)).map((n) => n.id));
  return [...travels].filter((x) => !hasAncestorIn(parents, x, travels));
}

/** What a drag that picked up `carried` still carries, by the rules of {@link draggedIdsFor}, now the tree holds
 *  `nodes`; `whole` is whether every row it picked up is still in the tree. */
export function stillCarried(nodes: readonly TreeNode[], carried: readonly string[]): { ids: string[]; whole: boolean } {
  const parents = parentsOf(nodes);
  return { ids: travelersOf(nodes, new Set(carried)), whole: carried.every((id) => parents.has(id)) };
}

/** Whether `target` is one of `ids` or sits beneath one. */
export function landsInside(nodes: readonly TreeNode[], ids: readonly string[], target: TreeDropTarget): boolean {
  if (target.parentId === null) return false;
  const set = new Set(ids);
  return set.has(target.parentId) || hasAncestorIn(parentsOf(nodes), target.parentId, set);
}

/** Whether dropping `ids` at `target` leaves them where they are. */
export function isNoopMove(nodes: readonly TreeNode[], ids: readonly string[], target: TreeDropTarget): boolean {
  const parents = parentsOf(nodes);
  if (!ids.every((id) => (parents.get(id) ?? null) === target.parentId)) return false;
  const sibs = siblingsOf(nodes, target.parentId).map((n) => n.id);
  return isNoopDrop(ids.map((id) => sibs.indexOf(id)), target.index, sibs.length);
}

export type KeyboardMove = 'up' | 'down' | 'out' | 'in';

/** Where a keyboard move sends `ids`, which share a parent; `null` when it cannot go that way. */
export function keyboardTarget(
  nodes: readonly TreeNode[],
  ids: readonly string[],
  move: KeyboardMove,
): TreeDropTarget | null {
  const parents = parentsOf(nodes);
  const parentId = parents.get(ids[0]!) ?? null;
  const sibs = siblingsOf(nodes, parentId);
  const at = ids.map((id) => sibs.findIndex((n) => n.id === id));
  const first = minOf(at);
  switch (move) {
    case 'up':
    case 'down': {
      const index = nudgeGap(at, move === 'up' ? -1 : 1, sibs.length);
      return index === null ? null : { parentId, index };
    }
    case 'out': {
      if (parentId === null) return null;
      const grand = parents.get(parentId) ?? null;
      return { parentId: grand, index: siblingsOf(nodes, grand).findIndex((n) => n.id === parentId) + 1 };
    }
    case 'in': {
      const prev = sibs[first - 1];
      return prev?.children ? { parentId: prev.id, index: prev.children.length } : null;
    }
  }
}
