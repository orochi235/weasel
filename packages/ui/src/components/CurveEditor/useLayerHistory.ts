import { useCallback, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import { createHistory, type Op } from '@weasel-js/history';
import { deepEqual } from '@weasel-js/registry';
import { openLayer, type LayerEntry } from './layerHost';

/** Undo steps the built-in history keeps. */
export const HISTORY_DEPTH = 100;

/** Every layer's state, by layer. */
export type LayerSnapshot = Map<LayerEntry, unknown>;

/** One edit's return to the states its layers started from, and the states it left them in. */
function editOp(before: LayerSnapshot, after: LayerSnapshot, restore: (snap: LayerSnapshot) => void): Op {
  const forward: Op = {
    label: 'edit',
    apply: () => restore(after),
    invert: () => ({ label: 'edit', apply: () => restore(before), invert: () => forward }),
  };
  return forward;
}

/** An edit reported to its consumer and not yet answered: the states it began from, and the layer it edited. */
interface Pending {
  before: LayerSnapshot;
  entry: LayerEntry;
}

/** Whether `entry`'s state is still the one `before` holds for it. */
const unchanged = (before: LayerSnapshot, entry: LayerEntry): boolean => deepEqual(before.get(entry), entry.state);

/**
 * The layered editor's built-in undo, on a `@weasel-js/history` stack.
 *
 * The editor is controlled, so a reported edit is a proposal: it becomes a step only once the edited layer's state
 * arrives changed, and one whose layer still holds its old state when the next edit begins, or an undo or redo is
 * taken, was declined and leaves history alone. A step holds the layers that had changed when it landed, the edited
 * one and any its consumer changed with it, so undoing it leaves alone what other layers did since.
 */
export function useLayerHistory(layers: () => readonly LayerEntry[]) {
  const [history] = useState(() => createHistory(null, { historyLimit: HISTORY_DEPTH }));
  const pending = useRef<Pending[]>([]);
  const scheduled = useRef(false);

  const snapshot = useCallback((): LayerSnapshot => {
    const m: LayerSnapshot = new Map();
    for (const entry of layers()) m.set(entry, entry.state);
    return m;
  }, [layers]);

  // Whether the last step restored any layer.
  const restored = useRef(false);
  const restore = useLatest((snap: LayerSnapshot) => {
    for (const entry of layers()) {
      if (!snap.has(entry)) continue;
      const prev = snap.get(entry);
      if (deepEqual(prev, entry.state)) continue;
      restored.current = true;
      openLayer(entry)?.commit(prev);
    }
  });

  /**
   * Records each pending edit whose layer has changed. `final`, the rest were declined and are dropped. Layers another
   * edit landing with it edited are that edit's, so one key that edits two layers is two steps, as it is reported.
   */
  const settle = useCallback((final: boolean) => {
    const landed = pending.current.filter((p) => !unchanged(p.before, p.entry));
    pending.current = final ? [] : pending.current.filter((p) => !landed.includes(p));
    const now = layers();
    for (const p of landed) {
      const before: LayerSnapshot = new Map();
      const after: LayerSnapshot = new Map();
      for (const entry of now) {
        if (!p.before.has(entry) || unchanged(p.before, entry)) continue;
        if (entry !== p.entry && landed.some((o) => o.entry === entry)) continue;
        before.set(entry, p.before.get(entry));
        after.set(entry, entry.state);
      }
      history.recordEntry([editOp(before, after, (snap) => restore.current(snap))], 'edit');
    }
  }, [history, layers, restore]);

  /** A layer's state has been written: settle once every layer rendered with it has written its own. */
  const arrived = useCallback(() => {
    if (pending.current.length === 0 || scheduled.current) return;
    scheduled.current = true;
    queueMicrotask(() => {
      scheduled.current = false;
      settle(false);
    });
  }, [settle]);

  /** An edit of `entry` that started from `before` has been reported, and waits on its consumer's answer. */
  const record = useCallback((before: LayerSnapshot, entry: LayerEntry) => {
    pending.current.push({ before, entry });
  }, []);

  /** A new edit begins: what is still pending was declined. */
  const begin = useCallback(() => settle(true), [settle]);

  /** Take steps until one restores something, so a step that would change nothing never spends a press. */
  const step = useCallback((can: () => boolean, take: () => void) => {
    settle(true);
    restored.current = false;
    while (!restored.current && can()) take();
    return restored.current;
  }, [settle]);
  const undo = useCallback(() => step(() => history.canUndo(), () => history.undo()), [history, step]);
  const redo = useCallback(() => step(() => history.canRedo(), () => history.redo()), [history, step]);

  return { snapshot, record, begin, arrived, undo, redo };
}
