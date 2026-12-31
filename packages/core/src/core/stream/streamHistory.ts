import type { HistoryStep, Journal } from '@weasel-js/history';
import { visitHistoryNodeIds } from '../scene/undo/historyIds';
import { asNodeId, type SceneHistory } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';

export function observeStreamHistory(history: SceneHistory, adopt: (id: NodeId) => boolean, changed: () => void): () => void {
  let adopted = false;
  const visit = (id: string): void => { if (adopt(asNodeId(id))) adopted = true; };
  const recorded = (step: HistoryStep): void => {
    if (step.kind !== 'push' && step.kind !== 'coalesce') return;
    adopted = false;
    for (const { ops, baseOps } of step.entries) {
      for (const op of ops) visitHistoryNodeIds(op, visit);
      if (baseOps !== ops) for (const op of baseOps) visitHistoryNodeIds(op, visit);
    }
    if (adopted) changed();
  };
  const journals = new Map<Journal, () => void>();
  const updateJournals = (): void => {
    const open = new Set(history.openJournals());
    for (const [journal, stop] of journals) {
      if (open.delete(journal)) continue;
      stop();
      journals.delete(journal);
    }
    for (const journal of open) journals.set(journal, journal.observe(recorded));
  };
  const stopHistory = history.observe(recorded);
  const stopJournals = history.observeJournal?.(updateJournals);
  updateJournals();
  return () => {
    stopHistory();
    stopJournals?.();
    for (const stop of journals.values()) stop();
    journals.clear();
  };
}
