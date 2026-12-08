import type { NodeId } from '@weasel-js/routing';
import { asNodeId, type Scene } from '@weasel-js/core';
import { prefStoredReset } from '@weasel-js/prefs';
import { deepEqual } from '@weasel-js/registry';
import type { LeafWrites, PanelLeaf } from '@weasel-js/ui/components/PanelCells';
import { commitLeaf, NO_SETTLE, writable, writeLeaf, type SettleOf } from './commitLeaf';
import { declaredField, nodeRoot } from './declaredFields';
import type { AnyNode } from './nodeModel';

/** The parts of a node a leaf's edit can write: its pose, its data, and the declared field the leaf names. */
interface Parts { pose: unknown; data: unknown; field: unknown }

/** What a node held before a draft wrote over it, part by part, and what the last draft left it holding. */
interface Held { before: Parts; left?: Parts }

/** A leaf's edit in flight: the nodes its first draft targeted, which its later drafts and its commit keep to
 *  whatever the selection does meanwhile, and what each held before it. */
interface Edit { ids: readonly NodeId[]; held: Map<NodeId, Held> }

const PARTS = ['pose', 'data', 'field'] as const;

/** A panel's writes, and the end of every edit it has in flight. */
export interface PanelWrites extends LeafWrites {
  /** Cancel every edit in flight, as a panel going away does: what its drafts wrote over goes back. */
  cancelAll(): void;
}

/** The writes of one panel over `scene`. Keep one per panel: it holds what the drafts in flight wrote over. */
export function leafWrites<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  settleOf: SettleOf = NO_SETTLE,
): PanelWrites {
  // By leaf path: the edit in flight.
  const drafted = new Map<string, Edit>();

  // A node deleted mid-edit has nothing to put back, and its id is kept no longer.
  const prune = (): void => {
    for (const [path, edit] of drafted) {
      for (const id of edit.held.keys()) if (!scene.get(id)) edit.held.delete(id);
      if (edit.held.size === 0) drafted.delete(path);
      else edit.ids = edit.ids.filter((id) => scene.get(id) !== undefined);
    }
  };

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

  const restore = ({ path }: Pick<PanelLeaf, 'path'>): void => {
    const edit = drafted.get(path);
    if (!edit) return;
    drafted.delete(path);
    const head = path.split('.')[0];
    // What a draft wrote over was legal when it was written, so it goes back to a node locked since, as undo does.
    scene.unlocked(() => scene.untracked(() => {
      for (const [id, held] of edit.held) putBack(id, head, held);
    }));
  };

  return {
    reset: (selection, leaves, label) => {
      prune();
      const ids = selection.current.map(asNodeId);
      const due = leaves.filter(writable);
      for (const leaf of due) restore(leaf);
      const held = () => ids.map((id) => {
        const node = scene.get(id);
        return node && [node.pose, node.data, nodeRoot(node as AnyNode, 'clip'), nodeRoot(node as AnyNode, 'units')];
      });
      scene.batch(`Reset ${label}`, () => {
        // A leaf bounded by another (`minAt`, `maxAt`) is reset against that one as it stands, which an earlier
        // row may not have reset yet: pass again until a pass changes nothing.
        for (let pass = 0; pass < due.length; pass++) {
          const was = held();
          for (const leaf of due) writeLeaf(scene, ids, leaf, () => prefStoredReset(leaf.leaf), settleOf);
          if (deepEqual(held(), was)) break;
        }
      });
    },
    cancel: restore,
    cancelAll: () => {
      for (const path of [...drafted.keys()]) restore({ path });
    },
    commit: (selection, leaf, next) => {
      prune();
      const ids = drafted.get(leaf.path)?.ids ?? selection.current.map(asNodeId);
      // A batch records a write from what the document holds, so the drafts come out first.
      restore(leaf);
      commitLeaf(scene, ids, leaf, next, settleOf);
    },
    draft: (selection, leaf, next) => {
      if (!writable(leaf)) return;
      prune();
      const head = leaf.path.split('.')[0];
      const edit = drafted.get(leaf.path) ?? { ids: selection.current.map(asNodeId), held: new Map<NodeId, Held>() };
      drafted.set(leaf.path, edit);
      const { ids, held: before } = edit;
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
