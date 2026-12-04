/**
 * The one journal a history may have open at a time: opening it, resuming a
 * suspended one, and refusing stack moves while one is open.
 */
import {
  createJournalInternal, _openInsideInternal, _resumeJournalInternal, _resumedByOwnerInternal, _refuseWhileActiveInternal as refuseWhileActive,
  type BeginJournalOptions, type Journal,
} from './journal';
import type { CreateHistoryOptions, History } from './historyTypes';

/** The options a journal's inner history inherits from its parent's. */
export type InheritedOptions = Pick<CreateHistoryOptions, 'coalesceWindowMs' | 'now' | 'debug' | 'selection'>;

/** `seal` ends the history's coalescing run: a suspended journal's edits lie beneath its next push, and
 *  closing one that was suspended changes or adds them there. */
export function createJournalSlot(adapter: unknown, inherited: InheritedOptions, seal: () => void) {
  let active: Journal | null = null;
  return {
    /** Throws while a journal is open. */
    refuse(): void {
      refuseWhileActive(active);
    },
    begin(history: History, opts: BeginJournalOptions): Journal {
      refuseWhileActive(active);
      let suspended = false;
      // A journal resumed without going through this slot, as `Journal.cancel` resumes one, still holds it.
      const j = createJournalInternal(history, adapter, opts, (state) => {
        if (state === 'active') active = j;
        else if (active === j) active = null;
        // Once suspended, its edits may lie beneath entries pushed since, so its close starts a new run too.
        if (state === 'suspended') suspended = true;
        if (suspended && state !== 'active') seal();
      }, inherited);
      active = j;
      return j;
    },
    /** The innermost journal open, since one holding another refuses every edit. */
    active: () => (active?.isActive() ? _openInsideInternal(active) ?? active : null),
    resume(history: History, journal: Journal): void {
      if (_resumedByOwnerInternal(journal, history)) return;
      refuseWhileActive(active, journal);
      _resumeJournalInternal(journal);
    },
  };
}
