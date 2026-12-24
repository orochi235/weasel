import type { History, HistoryStep } from '@weasel-js/history';
import type { StepEntry } from './sessionLog';

/** What `history` had to redo at one point, kept so it can be put back. */
export interface RedoAtEntry {
  /** Follow one step of the history. */
  note(step: HistoryStep): void;
  /** Make the redo stack what it was, the document and the undo stack standing as they did. `apply` pushes an entry
   *  again whose redo the history no longer holds. */
  restore(apply: (entry: StepEntry) => void): void;
}

/** Remember `history`'s redo stack as it is now. */
export function rememberRedo(history: History): RedoAtEntry {
  const redoIds = (): number[] => history.entries().redo.map((e) => e.id);
  let ids = redoIds();
  /** Those of them a push has taken off the redo stack, which a history that does not branch evicts. */
  const retired = new Map<number, StepEntry>();

  function note(step: HistoryStep): void {
    if (step.kind === 'push') {
      for (const entry of step.retired ?? []) if (ids.includes(entry.id)) retired.set(entry.id, entry);
    } else if (step.kind === 'drop') {
      // The host let go of these itself.
      const at = ids.findIndex((id) => step.entries.some((e) => e.id === id));
      if (at >= 0) ids = ids.slice(0, at);
    } else if (step.kind === 'clear' || step.kind === 'restore') {
      ids = redoIds();
      retired.clear();
    }
  }

  /** Step onto entry `id`, from the redo stack, a kept branch, or what was remembered of it; false when it is gone. */
  function stepOnto(id: number, apply: (entry: StepEntry) => void): boolean {
    if (history.entries().redo[0]?.id !== id) {
      if (!history.branches().some((b) => b.id === id)) {
        const entry = retired.get(id);
        if (entry) apply(entry);
        return entry !== undefined;
      }
      history.switchBranch(id);
    }
    history.redo();
    return true;
  }

  function restore(apply: (entry: StepEntry) => void): void {
    const now = redoIds();
    if (now.length === ids.length && now.every((id, i) => id === ids[i])) return;
    const depth = history.undoDepth();
    try {
      for (const id of ids) if (!stepOnto(id, apply)) break;
      history.dropRedo();
    } finally {
      if (history.undoDepth() !== depth) history.goto(depth);
    }
  }
  return { note, restore };
}
