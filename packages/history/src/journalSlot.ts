/**
 * The one journal a history may have open at a time: opening it, resuming a
 * suspended one, and refusing stack moves while one is open.
 */
import { createEmitter } from '@weasel-js/registry';
import {
  createJournalInternal, _journalHistoryInternal, _openInsideInternal, _pendingCommitInternal, type PendingCommit, _resumeJournalInternal, _resumedByOwnerInternal, _refuseWhileActiveInternal as refuseWhileActive, _sealsParentInternal,
  type Journal, type JournalOptions,
} from './journal';
import type { CreateHistoryOptions, History } from './historyTypes';

/** The options a journal's inner history inherits from its parent's. */
export type InheritedOptions = Pick<CreateHistoryOptions, 'coalesceWindowMs' | 'now' | 'debug' | 'selection'>;

/** `seal` ends the history's coalescing run: a suspended journal's edits lie beneath its next push, and
 *  closing one that was suspended changes or adds them there. `settled` hears the last unclosed journal close. */
export function createJournalSlot(adapter: unknown, inherited: InheritedOptions, seal: () => void, settled?: () => void) {
  let active: Journal | null = null;
  const changed = createEmitter();
  /** Every journal opened here and not yet closed, active or suspended, in the order they were opened. */
  const unclosed = new Set<Journal>();
  /** The active journal is a batch's: `History.batch` opened it, and no reader hears of it. */
  let batching = false;
  const refuseInBatch = (): void => {
    if (batching) throw new Error('A batch on this history is still writing its entry — do this once it returns');
  };
  const refuse = (): void => {
    refuseInBatch();
    refuseWhileActive(active);
  };
  return {
    observeJournal: changed.subscribe,
    /** Throws while a journal or a batch is open. */
    refuse,
    /** Throws while a batch is open. */
    refuseInBatch,
    /** The history the open batch's edits go to, or undefined outside one. */
    batch: (): History | undefined => (batching && active ? _journalHistoryInternal(active) : undefined),
    begin(history: History, opts: JournalOptions): Journal {
      refuse();
      const j = createJournalInternal(history, adapter, opts, (state) => {
        const before = active;
        const quiet = batching;
        if (state === 'active') active = j;
        else if (active === j) {
          active = null;
          batching = false;
        }
        if (state === 'closed') {
          unclosed.delete(j);
          if (unclosed.size === 0) settled?.();
        }
        if (state !== 'active' && _sealsParentInternal(j)) seal();
        if (active !== before && !quiet) changed.emit();
      }, inherited);
      active = j;
      batching = opts.batch !== undefined;
      unclosed.add(j);
      if (!batching) changed.emit();
      return j;
    },
    /** The entry each unclosed journal's commit would record here, in the order they were opened, leaving out those
     *  that applied nothing. */
    pending(): PendingCommit[] {
      return [...unclosed].map(_pendingCommitInternal).filter((p): p is PendingCommit => p !== null);
    },
    /** Every journal opened here and not yet closed. */
    unclosed: (): ReadonlySet<Journal> => unclosed,
    /** The innermost journal open, since one holding another refuses every edit. */
    active: () => (active?.isActive() && !batching ? _openInsideInternal(active) ?? active : null),
    resume(history: History, journal: Journal): void {
      refuseInBatch();
      if (_resumedByOwnerInternal(journal, history)) return;
      refuseWhileActive(active, journal);
      _resumeJournalInternal(journal);
    },
  };
}
