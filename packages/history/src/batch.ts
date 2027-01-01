/** `History.batch`: a journal no reader hears of, open while `write` runs and committed as it returns. */
import type { createJournalSlot } from './journalSlot';
import type { Journal } from './journal';
import type { History, HistoryBatchOptions } from './historyTypes';
import type { HistoryLogger } from './serialized';
import { textOf } from './textOf';

export interface BatchEnv {
  journals: Pick<ReturnType<typeof createJournalSlot>, 'batch'>;
  /** Open a batch's journal on the history; throws while a journal is active. */
  begin(label: string, options: HistoryBatchOptions): Journal;
  logger: HistoryLogger;
}

/** Close `journal` after a throw: its edits taken back, or, when one of them throws as it is taken back, kept as an
 *  entry, since left open it would refuse every edit after. */
function abandon(journal: Journal, logger: HistoryLogger): void {
  try {
    journal.cancel();
  } catch (err) {
    logger.warn(`batch: taking its edits back threw, so they stay as an entry: ${textOf(err)}`);
    if (journal.isActive()) journal.commit();
  }
}

export function createBatch({ journals, begin, logger }: BatchEnv): History['batch'] {
  return (label, write, options = {}) => {
    const outer = journals.batch();
    // Its own journal inside the open one's: a throw takes back its edits alone, and the outer entry's label and key stand.
    if (outer) return outer.batch(label, write);
    const journal = begin(label, options);
    try {
      const result = write();
      journal.commit();
      return result;
    } catch (err) {
      // Closed already when what threw was a listener hearing of its entry.
      if (journal.isActive()) abandon(journal, logger);
      throw err;
    }
  };
}
