import type { NodeId } from '@weasel-js/core';
import type { Action } from '@weasel-js/routing';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { isAnnotationLayer, paintsGroupBox } from '@weasel-js/core';
import { asNodeId, DRAWS_CHILDREN, DRAWS_SELF, nodeGates, type AnyNode, type AnyScene, type NodeGates, pressTarget, reachableInGroup } from '@weasel-js/core/engine';

/** Whether `node` is a group with children that puts nothing on screen: no box of its own, and nothing drawn under
 *  it at any depth. */
function showsNothing(scene: AnyScene, gates: NodeGates, node: AnyNode): boolean {
  const shows = (n: AnyNode): boolean => {
    const parts = gates.parts(n);
    if ((parts & DRAWS_SELF) !== 0 && (n.kind !== 'group' || n.consumesChildren === true || paintsGroupBox(n.data, n.pose))) return true;
    return (parts & DRAWS_CHILDREN) !== 0 && scene.childrenOf(n.id).some((id) => shows(scene.get(id)!));
  };
  return node.kind === 'group' && scene.childrenOf(node.id).length > 0 && !shows(node);
}

/**
 * Static descriptor for the `selectAll` Action. Selects every scene node the
 * user can see and reach — hidden and locked nodes, pages and the page run
 * (`nodeGates`), and nodes on a layer the asking view does not paint, are left
 * out. Inside an entered group it selects only what the group holds. A group is
 * selected alone, as a press would take it, never beside its own members, and
 * brings what it holds with it, hidden members included; one that shows
 * nothing in the asking view is left out. With nothing to select, the
 * selection is cleared.
 */
export const selectAllAction: Action & { requires: string[] } = {
  id: 'selectAll',
  label: 'Select All',
  defaultBinding: [{ spec: { kind: 'key', key: 'a', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'selectAll.key' } }],
  eligible: { capability: 'node.select' },
  requires: ['scene', 'selection', 'view', 'enteredGroup'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene;
      const view = deps.view;
      if (!scene) return;
      // The node walk carries the layer each id sits on, which `view` gates.
      const visible = new Set(scene.layers.filter((l) => l.visible !== false).map((l) => l.id));
      const gates = nodeGates(scene, (layer) => visible.has(layer) && view?.layerIsPainted?.(layer) !== false);
      const group = deps.enteredGroup?.get() ?? null;
      const node = (id: string) => scene.get(asNodeId(id));
      const tree = { getParent: (id: string) => node(id)?.parent ?? null, getNode: node };
      const all: NodeId[] = scene.renderOrderNodes()
        .filter((n) => reachableInGroup(scene, group, n.id)
          && pressTarget(tree, n.id, group) === n.id
          && !isAnnotationLayer(scene.layers.find((l) => l.id === n.layer))
          && view?.layerIsPainted?.(n.layer) !== false
          && !gates.hidden(n.id)
          && !gates.locked(n.id)
          && !gates.structure(n)
          && !showsNothing(scene, gates, n))
        .map((n) => n.id);
      deps.selection?.set(all);
    },
  },
};
