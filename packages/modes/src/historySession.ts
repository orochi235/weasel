import type { History, Op } from '@weasel-js/history';
import { inverseOf, trackSessionEntries } from './sessionEntries';

/** A soft mode's edits recorded straight onto `history`, with no journal of their own. */
export interface HistorySession {
  /** Return `history` to where it stood when the session began. Edits a capped history evicted, which no undo
   *  reaches, are taken back by one entry of their own. */
  discard(): void;
  /** Stop following `history`. */
  stop(): void;
}

/** The label of the entry a discard records when the history evicted some of the session's edits. */
const DISCARD_LABEL = 'Discard';

/** Follow `history` from now, so the edits made since can be taken back. */
export function beginHistorySession(history: History): HistorySession {
  /** The id the session's first entry on `history` gets. */
  const firstEntryId = history.nextEntryId();
  /** The undo stack's ids at the start, oldest first, and the forward ops of each of them the session
   *  undid, so `discard` can apply them again once a new edit has dropped them. */
  const entryIds: readonly number[] = history.entries().undo.map((e) => e.id);
  const undoneBeforeEntry = new Map<number, { label: string; ops: readonly Op[] }>();
  /** The entry on top at the start, and, once an edit in the session has coalesced into it (as a text
   *  edit joining its insert does on purpose), its forward ops and what the session added. */
  const topAtEntryId: number | undefined = entryIds[entryIds.length - 1];
  let coalesced: { label: string; ops: readonly Op[]; added: Op[] } | null = null;
  /** The entries from before the session it has undone and not redone. */
  const undoneNow = new Set<number>();
  const own = trackSessionEntries(history, firstEntryId);
  const stopFollowing = history.observe((step) => {
    if (step.kind === 'coalesce') {
      for (const e of step.entries) {
        if (e.id !== topAtEntryId) continue;
        coalesced = { label: e.label, ops: e.ops, added: [...(coalesced?.added ?? []), ...e.applied] };
      }
      return;
    }
    if (step.kind === 'redo') for (const e of step.entries) undoneNow.delete(e.id);
    if (step.kind !== 'undo' && step.kind !== 'goto') return;
    const onStack = step.kind === 'goto' ? new Set(history.entries().undo.map((e) => e.id)) : null;
    for (const e of step.entries) {
      if (e.id >= firstEntryId) continue;
      undoneBeforeEntry.set(e.id, { label: e.label, ops: e.ops });
      if (onStack?.has(e.id)) undoneNow.delete(e.id);
      else undoneNow.add(e.id);
    }
  });

  const stop = (): void => { stopFollowing(); own.stop(); };

  const topId = (stack: readonly { id: number }[]): number | undefined => stack[stack.length - 1]?.id;

  /** Return `history` to where it stood at entry: undo every entry pushed since, and any the mode redid,
   *  leaving none it pushed to redo, then bring back each entry from before the mode that the mode undid. */
  function discard(): void {
    const sinceEntry = (id: number): boolean => id >= firstEntryId || !entryIds.includes(id);
    for (let top = topId(history.entries().undo); top !== undefined && sinceEntry(top);) {
      history.undo();
      const after = topId(history.entries().undo);
      if (after === top) break;
      top = after;
    }
    // `entries().redo` lists the next redo first. Drop the mode's own entries from it, stepping over the
    // entries from before the mode that come ahead of them so they stay to redo.
    const ahead = history.entries().redo.findIndex((e) => e.id >= firstEntryId);
    if (ahead >= 0) {
      for (let k = 0; k < ahead; k++) history.redo();
      history.dropRedo();
      for (let k = 0; k < ahead; k++) history.undo();
    }
    restoreTopAtEntry();
    if (own.evicted().length > 0) {
      takeBackEvicted();
      return;
    }
    const top = topId(history.entries().undo);
    const start = top === undefined ? 0 : entryIds.indexOf(top) + 1;
    if (start === 0 && top !== undefined) return;
    for (let k = start; k < entryIds.length; k++) {
      const id = entryIds[k]!;
      if (id === topAtEntryId && coalesced) {
        reapplyTopAtEntry(coalesced);
        continue;
      }
      if (history.entries().redo[0]?.id === id) {
        history.redo();
        continue;
      }
      const lost = undoneBeforeEntry.get(id);
      if (!lost) break;
      history.seal();
      history.applyOps([...lost.ops], lost.label);
    }
  }

  /** With the session's edits the history still holds undone, take back those it evicted, as one entry, since no undo
   *  reaches them. Every entry from before the session was evicted first, so each the session undid is applied again. */
  function takeBackEvicted(): void {
    history.seal();
    history.applyOps(inverseOf(own.evicted()), DISCARD_LABEL);
    for (const id of entryIds) {
      const lost = undoneBeforeEntry.get(id);
      if (!lost || !undoneNow.has(id)) continue;
      history.seal();
      history.applyOps([...lost.ops], lost.label);
    }
  }

  /** Take out what the mode coalesced into the entry on top at entry, leaving one entry in its place
   *  whose undo returns to where that entry's did. */
  function restoreTopAtEntry(): void {
    if (!coalesced || topId(history.entries().undo) !== topAtEntryId) return;
    history.undo();
    history.dropRedo();
    reapplyTopAtEntry(coalesced);
  }

  /** Apply the entry on top at entry as it was before the mode coalesced into it, with it undone. Its
   *  redo carries what the mode added, so it is applied anew rather than redone. */
  function reapplyTopAtEntry({ label, ops, added }: NonNullable<typeof coalesced>): void {
    history.seal();
    history.applyOps([...ops, ...added.map((op) => op.invert()).reverse()], label);
  }

  return { discard, stop };
}
