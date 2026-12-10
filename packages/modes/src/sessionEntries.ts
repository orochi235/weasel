import type { History, HistoryStep, Op } from '@weasel-js/history';

/** A session's own entries on `history`'s undo stack, and the forward ops of those a capped history evicted. */
export interface SessionEntries {
  /** The forward ops of each of the session's entries the history evicted while they were applied, oldest first. */
  evicted(): readonly (readonly Op[])[];
  /** Stop following `history`. */
  stop(): void;
}

/** Follow the entries `history` gives ids from `firstEntryId` on. Eviction reports no step, so a push that leaves one
 *  of them off the undo stack evicted it. */
export function trackSessionEntries(history: History, firstEntryId: number): SessionEntries {
  const live = new Map<number, readonly Op[]>();
  const evicted: (readonly Op[])[] = [];
  const own = (step: HistoryStep) => step.entries.filter((e) => e.id >= firstEntryId);
  const evict = (id: number): void => {
    const ops = live.get(id);
    if (ops === undefined) return;
    evicted.push(ops);
    live.delete(id);
  };
  const stop = history.observe((step) => {
    switch (step.kind) {
      case 'push':
      case 'redo':
        for (const e of own(step)) live.set(e.id, e.ops);
        if (step.kind === 'push') {
          const onStack = new Set(history.entries().undo.map((e) => e.id));
          for (const id of [...live.keys()].sort((a, b) => a - b)) if (!onStack.has(id)) evict(id);
        }
        return;
      case 'coalesce':
        for (const e of own(step)) if (live.has(e.id)) live.set(e.id, e.ops);
        return;
      case 'undo':
        for (const e of own(step)) live.delete(e.id);
        return;
      case 'prune':
        for (const e of own(step)) evict(e.id);
        return;
      case 'goto': {
        const onStack = new Set(history.entries().undo.map((e) => e.id));
        for (const e of own(step)) {
          if (onStack.has(e.id)) live.set(e.id, e.ops);
          else live.delete(e.id);
        }
        return;
      }
      case 'clear':
      case 'restore':
        live.clear();
        return;
      default:
    }
  });
  return { evicted: () => evicted, stop };
}

/** One edit taking back `entries`, each applied in order, newest first. */
export function inverseOf(entries: readonly (readonly Op[])[]): Op[] {
  return entries.flatMap((ops) => ops.map((op) => op.invert())).reverse();
}
