import type { History, Op } from '@weasel-js/history';
import { rememberRedo } from './redoAtEntry';
import { createSessionLog, inverseOf, reapplied, type LogRecord } from './sessionLog';

/** A soft mode's edits recorded straight onto `history`, with no journal of their own. */
export interface HistorySession {
  /** Return the document, and `history` as far as it can, to where they stood when the session began. Edits no undo
   *  reaches, evicted by a capped history or cleared from it, are taken back by one entry of their own. */
  discard(): void;
  /** Stop following `history`. */
  stop(): void;
}

/** The label of the entry a discard records to take back edits no undo reaches. */
const DISCARD_LABEL = 'Discard';

/** The ops that take back `record`'s change. */
function takenBack(record: LogRecord): Op[] {
  switch (record.kind) {
    case 'applied': return inverseOf(reapplied(record.entry));
    case 'added': return inverseOf(record.added);
    case 'undone': return reapplied(record.entry);
  }
}

/** Follow `history` from now, so the edits made since can be taken back. */
export function beginHistorySession(history: History): HistorySession {
  const log = createSessionLog(history);
  const { records, created } = log;
  const redo = rememberRedo(history);
  /** Set while a discard steps the history itself, and removes each record as it takes it back. */
  let discarding = false;
  const stop = history.observe((step) => {
    if (discarding) return;
    log.note(step);
    redo.note(step);
  });

  const last = (): LogRecord | undefined => records[records.length - 1];
  const top = (): number | undefined => {
    const { undo } = history.entries();
    return undo[undo.length - 1]?.id;
  };

  /** Run `move`, then `moved` if it changed how deep the undo stack is, which it can and still throw. */
  function step(move: () => void, moved: () => void): boolean {
    const depth = history.undoDepth();
    try {
      move();
    } finally {
      if (history.undoDepth() !== depth) moved();
    }
    return history.undoDepth() !== depth;
  }

  /** Take back the last record by an undo or a redo, or answer false when neither reaches it. */
  function stepBack(record: LogRecord): boolean {
    const { id } = record.entry;
    const pop = (): void => { records.pop(); };
    if (record.kind === 'applied') return top() === id && step(() => history.undo(), pop);
    if (record.kind === 'added') return false;
    if (history.entries().redo[0]?.id !== id) {
      if (!history.branches().some((b) => b.id === id)) return false;
      history.switchBranch(id);
    }
    return step(() => history.redo(), pop);
  }

  function push(ops: Op[], label: string): void {
    history.seal();
    history.applyOps(ops, label);
    history.seal();
  }

  /** Undo the entry on top at entry, when the session's edits coalesced into it, so that it can be applied again
   *  without them. */
  function undoCoalescedInto(record: LogRecord | undefined): void {
    if (record?.kind !== 'added' || top() !== record.entry.id) return;
    step(() => history.undo(), () => { records.push({ kind: 'undone', entry: record.entry }); });
  }

  /** Take back what no undo or redo reaches, newest first: an entry from before the session that it undid is applied
   *  again under its own label, less what the session coalesced into it, and the rest goes as one `Discard` entry.
   *  Answers whether it recorded one. */
  function takeBackRest(): boolean {
    const wasThere = (r: LogRecord | undefined): boolean => r?.kind === 'undone' && !created.has(r.entry.id);
    let recorded = false;
    while (records.length > 0) {
      let from = records.length;
      while (from > 0 && !wasThere(records[from - 1])) from--;
      if (from < records.length) {
        push(records.slice(from).reverse().flatMap(takenBack), DISCARD_LABEL);
        records.length = from;
        recorded = true;
        continue;
      }
      const { entry } = records[from - 1]!;
      const older = records[from - 2];
      const added = older?.kind === 'added' && older.entry.id === entry.id ? older.added : undefined;
      push([...reapplied(entry), ...(added ? inverseOf(added) : [])], entry.label);
      records.length = from - (added ? 2 : 1);
      // The version it replaces still holds the session's edits.
      if (added) history.dropBranch?.(entry.id);
    }
    return recorded;
  }

  function discard(): void {
    discarding = true;
    try {
      for (let record = last(); record && stepBack(record); record = last());
      undoCoalescedInto(last());
      // With a `Discard` entry on it the undo stack is not as it was, and pushing the redo entries again could evict more.
      if (takeBackRest()) history.dropRedo();
      else redo.restore((entry) => push(reapplied(entry), entry.label));
      for (const id of created) history.dropBranch?.(id);
    } finally {
      discarding = false;
    }
  }

  return { discard, stop };
}
