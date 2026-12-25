import type { NodeId } from '@weasel-js/routing';
import { asNodeId, isEditingSession, type Scene } from '@weasel-js/core';
import { prefStoredReset } from '@weasel-js/prefs';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import type { LeafWrites, PanelLeaf } from '@weasel-js/ui/components/PanelCells';
import { commitLeaf, NO_SETTLE, writable, writeLeaf, type SettleOf } from './commitLeaf';
import { declaredField, nodeRoot } from './declaredFields';
import type { AnyNode } from './nodeModel';
import { changedPaths, covers, hasContainer, putAt, valueAt, type RootPath, type Roots } from './pathChanges';

/** One path a leaf's drafts changed in a node: what it held before the first of them, and what the last left. */
interface Change { path: RootPath; before: unknown; left: unknown }

/** A leaf's edit in flight: the nodes its first draft targeted, which its later drafts and its commit keep to
 *  whatever the selection does meanwhile, and in each the paths its drafts changed. Kept by path rather than by
 *  root, so two edits sharing a root, or a write beside the edit, each keep their own change when one is undone. */
interface Edit { ids: readonly NodeId[]; held: Map<NodeId, Change[]> }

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

  // The roots a leaf's edit can write: pose and data (a settle may write either), and the declared field it names.
  const rootsOf = (id: NodeId, head: string | undefined): Roots | null => {
    const node = scene.get(id);
    if (!node) return null;
    const roots: Record<string, unknown> = { pose: node.pose, data: node.data };
    if (head !== undefined && declaredField(head)) setOwn(roots, head, nodeRoot(node as AnyNode, head));
    return roots;
  };

  // A draft is put back through the document, as `unlocked` lifts node locks: an editing session turned read-only
  // partway through refuses the gesture's commit, so its drafts have to come back out.
  const doc: Scene<TData, TLayer, TPose> = isEditingSession(scene) ? scene.document : scene;

  // Each path still holding what the last draft left goes back; a path changed since keeps that change.
  const putBack = (id: NodeId, head: string | undefined, changes: readonly Change[]): void => {
    const at = rootsOf(id, head);
    if (!at) return;
    const next = new Map<string, unknown>();
    for (const { path, before, left } of changes) {
      const now = valueAt(at, path);
      if (!deepEqual(now, left) || deepEqual(now, before) || !hasContainer(at, path)) continue;
      const root = path[0]!;
      next.set(root, putAt(next.has(root) ? next.get(root) : getOwn(at, root), path.slice(1), before));
    }
    for (const [root, value] of next) {
      if (root === 'pose') doc.setPose(id, value as TPose);
      else if (root === 'data') doc.update(id, { data: value as TData });
      else declaredField(root)?.write(doc, id, value);
    }
  };

  const restore = ({ path }: Pick<PanelLeaf, 'path'>): void => {
    const edit = drafted.get(path);
    if (!edit) return;
    drafted.delete(path);
    const head = path.split('.')[0];
    // What a draft wrote over was legal when it was written, so it goes back to a node locked since, as undo does.
    doc.unlocked(() => doc.untracked(() => {
      for (const [id, changes] of edit.held) putBack(id, head, changes);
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
      const edit = drafted.get(leaf.path) ?? { ids: selection.current.map(asNodeId), held: new Map<NodeId, Change[]>() };
      drafted.set(leaf.path, edit);
      const was = new Map<NodeId, Roots>();
      for (const id of edit.ids) {
        const at = rootsOf(id, head);
        if (!at) continue;
        was.set(id, at);
        // A path changed since the last draft left it starts over from that change: an edit that never committed
        // (a drag that ended elsewhere) must not put back what the path held before it.
        for (const change of edit.held.get(id) ?? []) {
          const now = valueAt(at, change.path);
          if (!deepEqual(now, change.left)) change.before = now;
        }
      }
      scene.untracked(() => writeLeaf(scene, edit.ids, leaf, next, settleOf));
      for (const [id, at] of was) {
        const now = rootsOf(id, head);
        // A node the draft left alone is held too, with nothing to put back, so the edit keeps to it.
        if (now) edit.held.set(id, recordChanges(edit.held.get(id) ?? [], at, now));
      }
    },
  };
}

/** `changes` with each path a write from `was` to `now` changed taken in, and what every one of them now holds. A path
 *  under one already held is that one's; one above paths already held takes them in, with what they held before. */
function recordChanges(changes: readonly Change[], was: Roots, now: Roots): Change[] {
  let out = [...changes];
  for (const path of changedPaths(was, now)) {
    if (out.some((c) => covers(c.path, path))) continue;
    let before = valueAt(was, path);
    for (const inner of out.filter((c) => covers(path, c.path))) before = putAt(before, inner.path.slice(path.length), inner.before);
    out = out.filter((c) => !covers(path, c.path));
    out.push({ path, before, left: undefined });
  }
  for (const change of out) change.left = valueAt(now, change.path);
  return out;
}
