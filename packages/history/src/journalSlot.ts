/**
 * The one journal a history may have open at a time: opening it, resuming a
 * suspended one, and refusing stack moves while one is open.
 */
import { createEmitter } from '@weasel-js/registry';
import {
  createJournalInternal, _openInsideInternal, _pendingCommitInternal, type PendingCommit, _resumeJournalInternal, _resumedByOwnerInternal, _refuseWhileActiveInternal as refuseWhileActive, _sealsParentInternal,
  type BeginJournalOptions, type Journal,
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
  return {
    observeJournal: changed.subscribe,
    /** Throws while a journal is open. */
    refuse(): void {
      refuseWhileActive(active);
    },
    begin(history: History, opts: BeginJournalOptions): Journal {
      refuseWhileActive(active);
      const j = createJournalInternal(history, adapter, opts, (state) => {
        const before = active;
        if (state === 'active') active = j;
        else if (active === j) active = null;
        if (state === 'closed') {
          unclosed.delete(j);
          if (unclosed.size === 0) settled?.();
        }
        if (state !== 'active' && _sealsParentInternal(j)) seal();
        if (active !== before) changed.emit();
      }, inherited);
      active = j;
      unclosed.add(j);
      changed.emit();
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
    active: () => (active?.isActive() ? _openInsideInternal(active) ?? active : null),
    resume(history: History, journal: Journal): void {
      if (_resumedByOwnerInternal(journal, history)) return;
      refuseWhileActive(active, journal);
      _resumeJournalInternal(journal);
    },
  };
}
