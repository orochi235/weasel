import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createHistory, useLatest } from '@weasel-js/core';
import { useKitSetting } from '@weasel-js/react';
import { HISTORY_COALESCE_MS } from '@weasel-js/ui/kit-settings';
import { SWAP, swapOp, type DocumentCodec, type DraftStorage, type OpenedDocument } from '@weasel-js/prefs/edit';

export interface DocumentOptions<V> {
  value: V;
  onChange(next: V): void;
  /** What the change list and the draft are measured against. */
  base: V;
  /** Whether two values are one: the hook's own from a host's, and the baseline from an edit. Default: `Object.is`. */
  same?: (a: V, b: V) => boolean;
  codec: DocumentCodec<V>;
  /** The draft found under `draftKey` as the editor mounted, which the document hands to `onChange` once. */
  opened: OpenedDocument<V> | null;
  draftKey?: string;
  draftStorage?: DraftStorage;
  /** Nothing sent is still waiting: what was last sent is in `base` now. */
  taken: boolean;
  /** The selection a step records and restores. */
  selection: { get(): string[]; set(ids: readonly string[]): void };
  /** Called with the value before and after each `commit`, ahead of handing it on: before is the value last handed
   *  to `onChange`, which a render may not have shown yet. Not called on undo or redo. */
  onCommit?(before: V, after: V): void;
}

export interface EditorDocument<V> {
  /** Replace the value as one step back; a value `same` reads as the current one is no step. Steps sharing a `coalesceKey` close together are one. */
  commit(next: V, coalesceKey?: string): void;
  step(to: 'undo' | 'redo'): void;
  canUndo: boolean;
  canRedo: boolean;
  /** When the draft was last kept; `null` with none. */
  draftSavedAt: number | null;
  /** The value last handed to `onChange`, ahead of the render that shows it. */
  current(): V;
  /** Run a submission, and remember what it carried once it succeeds: the value, or what `carried` keeps of it. */
  send(run: () => Promise<void> | void, carried?: (value: V) => V): Promise<void>;
}

interface Swap<V> { before: V; after: V }

/** One controlled value's undo history, its draft in storage, and what of it was sent. */
export function useDocument<V>(options: DocumentOptions<V>): EditorDocument<V> {
  const { value, base, codec, opened, draftKey, draftStorage, taken, same = Object.is } = options;
  const latest = useLatest(options);
  const emitted = useRef(value);
  // The baseline the value was edited on, whose code it holds: a submission is packed and taken against it.
  const editedOn = useRef(base);
  const coalesceMs = useLatest(useKitSetting('history.coalesceMs') ?? HISTORY_COALESCE_MS);
  const hand = (next: V) => {
    emitted.current = next;
    latest.current.onChange(next);
  };
  const [history] = useState(() =>
    createHistory(null, {
      coalesceWindowMs: () => coalesceMs.current,
      selection: {
        get: () => latest.current.selection.get(),
        set: (ids) => latest.current.selection.set(ids),
      },
      rebuildOp: (name, args) => (name === SWAP ? swapOp((args as Swap<V>).before, (args as Swap<V>).after, hand) : null),
    }),
  );
  useSyncExternalStore(history.subscribe, history.getVersion, history.getVersion);
  // The draft follows every step, with the steps around it; back at the baseline there is nothing to keep.
  const [draftSavedAt, setDraftSavedAt] = useState(() => opened?.savedAt ?? null);
  const keep = () => {
    if (draftKey === undefined) return;
    // The latest baseline: a send that lands keeps the draft after the render it began in.
    const now = latest.current.base;
    const savedAt = same(emitted.current, now) ? null : Date.now();
    if (savedAt === null) codec.dropDraft(draftKey, draftStorage);
    else codec.saveDraft(draftKey, emitted.current, now, history.serialize(), savedAt, draftStorage);
    setDraftSavedAt(savedAt);
  };
  // Effects run again with nothing changed under Strict Mode: a value taken in, and a draft restored, stay so.
  const seen = useRef(value);
  const restored = useRef(false);
  useEffect(() => {
    if (Object.is(value, seen.current)) return;
    seen.current = value;
    if (same(value, emitted.current)) return;
    emitted.current = value;
    editedOn.current = base;
    history.clear();
    // The draft follows the host's value too, or the next editor would open the edits just dropped.
    keep();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new value from the host is the only thing that sets this off
  }, [value, history, same]);
  useEffect(() => {
    if (!opened || draftKey === undefined || restored.current) return;
    restored.current = true;
    hand(opened.value);
    if (opened.stacks) history.restore(opened.stacks);
    // Saved again as an edit of this baseline, so the next editor has nothing to carry.
    if (opened.met === 'carried') codec.saveDraft(draftKey, opened.value, base, history.serialize(), opened.savedAt, draftStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a draft is opened once, by the editor that finds it
  }, []);

  const sent = useRef<unknown>(null);
  // Sends numbered as they leave, and the newest that has landed: one landing after a later send must not replace it.
  const sends = useRef({ left: 0, landed: 0 });
  // How many times the host has said its submissions are taken: one said while a send was out may be about that send.
  const takings = useRef(0);
  const takeSent = () => {
    const now = latest.current.base;
    const next = codec.afterTaken(emitted.current, sent.current, now, editedOn.current);
    editedOn.current = now;
    sent.current = null;
    if (draftKey !== undefined) codec.dropSent(draftKey, draftStorage);
    hand(next);
    history.clear();
    keep();
  };
  useEffect(() => {
    sent.current ??= draftKey === undefined ? null : codec.openSent(draftKey, draftStorage);
    if (taken) takings.current += 1;
    if (taken && sent.current !== null) takeSent();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the host's word is the only thing that sets this off
  }, [taken]);

  return {
    commit(next, coalesceKey) {
      // What the last commit or step handed on, which a render may not have shown yet.
      const before = emitted.current;
      if (same(before, next)) return;
      latest.current.onCommit?.(before, next);
      history.applyOps([swapOp(before, next, hand, coalesceKey)], 'edit schema');
      keep();
    },
    step(to) {
      history[to]();
      keep();
    },
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    draftSavedAt,
    current: () => emitted.current,
    async send(run, carried) {
      const packed = codec.packSent(carried ? carried(emitted.current) : emitted.current, editedOn.current);
      // eslint-disable-next-line no-restricted-syntax -- the newest send to land wins, not the newest to leave
      const mine = ++sends.current.left;
      const said = takings.current;
      await run();
      if (mine < sends.current.landed) return;
      sends.current.landed = mine;
      sent.current = packed;
      if (draftKey !== undefined) codec.saveSent(draftKey, packed, draftStorage);
      // The host took it before its promise settled, and will not say so again.
      if (takings.current > said && latest.current.taken) takeSent();
    },
  };
}
