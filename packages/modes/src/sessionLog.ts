import type { History, HistoryStep, Op } from '@weasel-js/history';

/** An entry as a history's step reports it. */
export type StepEntry = HistoryStep['entries'][number];

/** One change to the document that nothing since has taken back. */
export type LogRecord =
  /** The entry was pushed or redone; `entry` is as last reported, with what has coalesced into it since. */
  | { readonly kind: 'applied'; readonly entry: StepEntry }
  /** Edits coalesced into an entry applied before the log began. */
  | { readonly kind: 'added'; readonly entry: StepEntry; readonly added: readonly Op[] }
  | { readonly kind: 'undone'; readonly entry: StepEntry };

export interface SessionLog {
  /** What changed the document since the log began, oldest first. Whoever takes a record's change back removes it. */
  readonly records: LogRecord[];
  /** The ids of the entries pushed since the log began. */
  readonly created: ReadonlySet<number>;
  /** Follow one step of the history. */
  note(step: HistoryStep): void;
}

/** `ops` inverted, newest first. */
export const inverseOf = (ops: readonly Op[]): Op[] => ops.map((op) => op.invert()).reverse();

/** Ops that apply `entry` as one batch whose undo returns to the state before it. Once an edit has coalesced into an
 *  entry its redo and its undo are different ops, so its base ops go first, taken back, for the undo to end on. */
export function reapplied({ ops, baseOps }: StepEntry): Op[] {
  return ops === baseOps ? [...ops] : [...baseOps, ...inverseOf(baseOps), ...ops];
}

/**
 * A log of the steps `history` takes from now that change the document. A step that takes back the one before it, an
 * undo of the entry just applied or a redo of the one just undone, removes that record instead of adding one, so what
 * is left leads from the document at the start to the document now. A step that moves only the stacks (an eviction, a
 * clear, a restore) changes no record.
 */
export function createSessionLog(history: History): SessionLog {
  const records: LogRecord[] = [];
  const created = new Set<number>();
  /** The entries whose edits are in the document, which says which way a step moved one. */
  const inDocument = new Set(history.entries().undo.map((e) => e.id));

  function apply(entry: StepEntry): void {
    inDocument.add(entry.id);
    const last = records[records.length - 1];
    if (last?.kind === 'undone' && last.entry.id === entry.id) records.pop();
    else records.push({ kind: 'applied', entry });
  }
  function undo(entry: StepEntry): void {
    inDocument.delete(entry.id);
    const last = records[records.length - 1];
    if (last?.kind === 'applied' && last.entry.id === entry.id) records.pop();
    else records.push({ kind: 'undone', entry });
  }
  function coalesce(entry: StepEntry): void {
    const last = records[records.length - 1];
    const same = last?.entry.id === entry.id ? last : undefined;
    if (same?.kind === 'applied') records[records.length - 1] = { kind: 'applied', entry };
    else if (same?.kind === 'added') records[records.length - 1] = { kind: 'added', entry, added: [...same.added, ...entry.applied] };
    else records.push({ kind: 'added', entry, added: entry.applied });
  }

  function note(step: HistoryStep): void {
    switch (step.kind) {
      case 'push':
        for (const entry of step.entries) {
          created.add(entry.id);
          apply(entry);
        }
        return;
      case 'coalesce':
        step.entries.forEach(coalesce);
        return;
      case 'undo':
      case 'redo':
      case 'goto':
        for (const entry of step.entries) (inDocument.has(entry.id) ? undo : apply)(entry);
        return;
      case 'restore':
        // The snapshot's entries are the host's, whatever ids they carry.
        created.clear();
        inDocument.clear();
        for (const { id } of history.entries().undo) inDocument.add(id);
        return;
      default:
    }
  }
  return { records, created, note };
}
