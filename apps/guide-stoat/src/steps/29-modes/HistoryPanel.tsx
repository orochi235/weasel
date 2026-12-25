import type { Scene } from '@weasel-js/core';
import { HistoryList } from '@weasel-js/ui/components/HistoryList';
import type { PathData } from './document';

/** The scene's undo stack, as the kit's history list. A mode's open journal is not on it: the list gains one row
 *  when the mode's session lands, and none when it is canceled. Until then the scene refuses to jump, so the rows are
 *  disabled. */
export function HistoryPanel({ scene }: { scene: Scene<PathData, 'default'> }) {
  // The state before the first entry has no entry of its own, so the list gets a row for it.
  const entries = [
    { id: 'start', label: 'Earliest retained state' },
    ...scene.historyEntries().map((entry) => ({ id: String(entry.id), label: entry.label })),
  ];
  return (
    <HistoryList
      className="modes-history"
      entries={entries} current={scene.historyIndex()} onJump={(index) => scene.jumpToHistoryIndex(index)}
      disabled={scene.history.activeJournal?.() != null}
      disabledReason="Leave the mode to jump through history"
    />
  );
}
