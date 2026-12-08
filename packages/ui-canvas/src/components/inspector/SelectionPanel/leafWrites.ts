import type { NodeId } from '@weasel-js/routing';
import { asNodeId, type Scene } from '@weasel-js/core';
import { prefStoredReset } from '@weasel-js/prefs';
import type { LeafWrites, PanelLeaf } from '@weasel-js/ui/components/PanelCells';
import { commitLeaf, NO_SETTLE, writable, writeLeaf, type SettleOf } from './commitLeaf';
import { declaredField, nodeRoot } from './declaredFields';
import type { AnyNode } from './nodeModel';

/** The parts of a node a leaf's edit can write: its pose, its data, and the declared field the leaf names. */
interface Parts { pose: unknown; data: unknown; field: unknown }

/** What a node held before a draft wrote over it, part by part, and what the last draft left it holding. */
interface Held { before: Parts; left?: Parts }

const PARTS = ['pose', 'data', 'field'] as const;

/** The writes of one panel over `scene`. Keep one per panel: it holds what the drafts in flight wrote over. */
export function leafWrites<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  settleOf: SettleOf = NO_SETTLE,
): LeafWrites {
  // By leaf path: what each node held before the first draft of the edit in flight.
  const drafted = new Map<string, Map<NodeId, Held>>();

  const partsOf = (id: NodeId, head: string | undefined): Parts | null => {
    const node = scene.get(id);
    return node ? { pose: node.pose, data: node.data, field: nodeRoot(node as AnyNode, head) } : null;
  };

  // Each part still holding what the last draft left goes back; a part changed since keeps that change.
  const putBack = (id: NodeId, head: string | undefined, held: Held): void => {
    const at = partsOf(id, head);
    const left = held.left;
    if (!at || !left) return;
    const due = (part: keyof Parts) => at[part] === left[part] && at[part] !== held.before[part];
    if (due('pose')) scene.setPose(id, held.before.pose as TPose);
    if (due('data')) scene.update(id, { data: held.before.data as TData });
    const field = declaredField(head);
    if (field && due('field')) field.write(scene, id, held.before.field);
  };

  const restore = (leaf: PanelLeaf): void => {
    const before = drafted.get(leaf.path);
    if (!before) return;
    drafted.delete(leaf.path);
    const head = leaf.path.split('.')[0];
    scene.untracked(() => {
      for (const [id, held] of before) putBack(id, head, held);
    });
  };

  return {
    reset: (selection, leaves, label) => {
      const ids = selection.current.map(asNodeId);
      const due = leaves.filter(writable);
      for (const leaf of due) restore(leaf);
      scene.batch(`Reset ${label}`, () => {
        for (const leaf of due) writeLeaf(scene, ids, leaf, () => prefStoredReset(leaf.leaf), settleOf);
      });
    },
    cancel: restore,
    commit: (selection, leaf, next) => {
      // A batch records a write from what the document holds, so the drafts come out first.
      restore(leaf);
      commitLeaf(scene, selection.current.map(asNodeId), leaf, next, settleOf);
    },
    draft: (selection, leaf, next) => {
      if (!writable(leaf)) return;
      const ids = selection.current.map(asNodeId);
      const head = leaf.path.split('.')[0];
      const before = drafted.get(leaf.path) ?? new Map<NodeId, Held>();
      drafted.set(leaf.path, before);
      for (const id of ids) {
        const at = partsOf(id, head);
        if (!at) continue;
        const held = before.get(id);
        if (!held) before.set(id, { before: at });
        // A part changed since the last draft left it starts over from that change: an edit that never committed
        // (a drag that ended elsewhere) must not put back what the part held before it.
        else for (const part of PARTS) if (held.left && at[part] !== held.left[part]) held.before[part] = at[part];
      }
      scene.untracked(() => writeLeaf(scene, ids, leaf, next, settleOf));
      for (const id of ids) {
        const held = before.get(id);
        const at = partsOf(id, head);
        if (held && at) held.left = at;
      }
    },
  };
}
