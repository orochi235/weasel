import { inPaintOrder, slotAbove, unionAabb, type Scene } from '@weasel-js/core';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import type { Stroke } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from '../05-tree/model';

type StoatScene = Scene<StoatData, StoatLayer>;

/** A group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };

// --8<-- [start:group-members-of]
/** What grouping `ids` would gather, back to front, with the parent and layer they share; null when nothing is
 *  selected, when the selected nodes sit under different parents or on different layers (the group stands on their
 *  one layer), or when a member or that parent is locked. */
export function groupMembersOf(scene: StoatScene, ids: readonly NodeId[]) {
  const nodes = ids.flatMap((id) => scene.get(id) ?? []);
  if (nodes.length === 0) return null;
  const parent = nodes[0].parent ?? null;
  const layer = nodes[0].layer;
  if (nodes.some((n) => (n.parent ?? null) !== parent || n.layer !== layer)) return null;
  const written = parent === null ? nodes.map((n) => n.id) : [parent, ...nodes.map((n) => n.id)];
  if (written.some((id) => scene.isLocked(id))) return null;
  return { parent, layer, nodes: inPaintOrder(scene, nodes) };
}
// --8<-- [end:group-members-of]

// --8<-- [start:group-selection]
/** Puts the selected nodes in a new group in the frontmost one's place, as one undo entry, and selects the group. */
export function groupSelection(scene: StoatScene, selection: SelectionApi): void {
  const members = groupMembersOf(scene, selection.get());
  const box = members && unionAabb(members.nodes.map((n) => n.pose));
  if (!members || !box) return;
  const { parent, layer, nodes } = members;
  const group = scene.batch('Group', () => {
    const id = scene.add({
      kind: 'group', layer, parent, index: slotAbove(scene, parent, nodes.at(-1)!.id),
      pose: box, data: { role: 'group', border: GROUP_BORDER },
    });
    for (const node of nodes) {
      // The group is a frame: each member's pose is re-expressed in it, so nothing moves on screen.
      const local = scene.composition.decompose(box, node.pose);
      if (local === null) throw new Error(`Boxes: ${node.id} cannot keep its place in the group`);
      scene.move(node.id, id);
      scene.setPose(node.id, local);
    }
    return id;
  });
  selection.set([group]);
}

/** The groups among `ids`, when ungrouping can take them all apart: null when there are none, or when one of them or
 *  a member it would free is locked. */
export function ungroupableOf(scene: StoatScene, ids: readonly NodeId[]): readonly NodeId[] | null {
  const groups = ids.filter((id) => scene.get(id)?.kind === 'group');
  const locked = groups.some((id) => [id, ...scene.childrenOf(id)].some((written) => scene.isLocked(written)));
  return groups.length === 0 || locked ? null : groups;
}

/** Dissolves every selected group into its parent, in its place, as one undo entry, and selects what it held. */
export function ungroupSelection(scene: StoatScene, selection: SelectionApi): void {
  const groups = ungroupableOf(scene, selection.get());
  if (!groups) return;
  const freed = scene.batch('Ungroup', () => groups.flatMap((id) => {
    const group = scene.get(id)!;
    const parent = group.parent ?? null;
    const at = (parent === null ? scene.roots : scene.childrenOf(parent)).indexOf(id);
    const children = [...scene.childrenOf(id)];
    children.forEach((child, i) => {
      // Folded through the group's frame, the child's pose is where it stands in the group's parent.
      const pose = scene.composition.compose(group.pose, scene.get(child)!.pose);
      scene.move(child, parent, at + i);
      scene.setPose(child, pose);
    });
    scene.remove(id);
    return children;
  }));
  selection.set(freed);
}
// --8<-- [end:group-selection]
