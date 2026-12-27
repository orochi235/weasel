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

/**
 * An edit and what its consumer did about it, gathered as the layers' new states arrive: each layer it changed, as that
 * layer stood just before the first commit answering the edit and as the last one left it.
 */
export interface TrackedEdit {
  readonly entry: LayerEntry;
  readonly before: LayerSnapshot;
  readonly after: LayerSnapshot;
}

/** Whether the edited layer holds something other than what the edit began from. */
const landed = ({ entry, before, after }: TrackedEdit): boolean => after.has(entry) && !deepEqual(before.get(entry), after.get(entry));

/** The layers whose states one render commit changed, with what each held before it. */
type Batch = Map<LayerEntry, unknown>;

/**
 * Credits `batch` to each of `edits` whose layer it changed, since a consumer updates other layers in the render that
 * answers an edit; a commit that left the edited layer alone answers nothing. Layers another edit in the batch edited
 * are that edit's.
 */
function credit(edits: readonly TrackedEdit[], batch: Batch): void {
  const answered = edits.filter((t) => batch.has(t.entry));
  for (const t of answered) {
    for (const [entry, prev] of batch) {
      if (entry !== t.entry && answered.some((o) => o.entry === entry)) continue;
      if (!t.before.has(entry)) t.before.set(entry, prev);
      t.after.set(entry, entry.state);
    }
  }
}

/** The states `edit` changed, at both ends, without those it left where it found them. */
function changed(edit: TrackedEdit): { before: LayerSnapshot; after: LayerSnapshot } {
  const moved = [...edit.after].filter(([entry, state]) => !deepEqual(edit.before.get(entry), state));
  return { before: new Map(moved.map(([entry]) => [entry, edit.before.get(entry)])), after: new Map(moved) };
}

/**
 * The layered editor's built-in undo, on a `@weasel-js/history` stack.
 *
 * The editor is controlled, so a reported edit is a proposal: it becomes a step only once the edited layer's state
 * arrives changed, and one whose layer still holds its old state when the next edit begins, or an undo or redo is
 * taken, was declined and leaves history alone. A step holds the edited layer and any its consumer changed in the same
 * commits, so undoing it leaves alone what other layers did meanwhile and since.
 */
export function useLayerHistory(layers: () => readonly LayerEntry[]) {
  const [history] = useState(() => createHistory(null, { historyLimit: HISTORY_DEPTH }));
  // The edit last opened, and those reported to their consumer and not yet answered.
  const open = useRef<TrackedEdit | null>(null);
  const pending = useRef<TrackedEdit[]>([]);
  const batch = useRef<Batch>(new Map());
  const scheduled = useRef(false);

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

  /** Records each pending edit that landed, in the order they were made. */
  const record = useCallback(() => {
    const done = pending.current.filter(landed);
    pending.current = pending.current.filter((t) => !done.includes(t));
    for (const t of done) {
      const { before, after } = changed(t);
      history.recordEntry([editOp(before, after, (snap) => restore.current(snap))], 'edit');
    }
  }, [history, restore]);

  /** One commit's arrivals are all in: credit them, and record what they answered. */
  const closeBatch = useCallback(() => {
    if (batch.current.size === 0) return;
    const arrivals: Batch = new Map([...batch.current].filter(([entry, prev]) => !deepEqual(prev, entry.state)));
    batch.current = new Map();
    credit(open.current ? [open.current, ...pending.current] : pending.current, arrivals);
    if (pending.current.some((t) => arrivals.has(t.entry))) record();
  }, [record]);

  /** A layer's state has been written, over `prev`. */
  const arrived = useCallback((entry: LayerEntry, prev: unknown) => {
    if (prev === entry.state || (!open.current && pending.current.length === 0)) return;
    batch.current.set(entry, prev);
    if (scheduled.current) return;
    scheduled.current = true;
    queueMicrotask(() => {
      scheduled.current = false;
      closeBatch();
    });
  }, [closeBatch]);

  /** Follows an edit of `entry` from here, in place of the last one opened. */
  const track = useCallback((entry: LayerEntry): TrackedEdit => {
    closeBatch();
    return (open.current = { entry, before: new Map([[entry, entry.state]]), after: new Map() });
  }, [closeBatch]);

  /** `edit` has been reported, and waits on its consumer's answer. */
  const report = useCallback((edit: TrackedEdit) => {
    if (open.current === edit) open.current = null;
    pending.current.push(edit);
  }, []);

  /** Records what has been answered so far; the rest may be yet. */
  const settle = useCallback(() => {
    closeBatch();
    record();
  }, [closeBatch, record]);

  /** A new edit begins: what is still pending was declined. */
  const begin = useCallback(() => {
    settle();
    open.current = null;
    pending.current = [];
  }, [settle]);

  /** Take steps until one restores something, so a step that would change nothing never spends a press. */
  const step = useCallback((can: () => boolean, take: () => void) => {
    begin();
    restored.current = false;
    while (!restored.current && can()) take();
    return restored.current;
  }, [begin]);
  const undo = useCallback(() => step(() => history.canUndo(), () => history.undo()), [history, step]);
  const redo = useCallback(() => step(() => history.canRedo(), () => history.redo()), [history, step]);

  return { track, report, begin, settle, committing: closeBatch, arrived, undo, redo };
}
