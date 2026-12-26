/**
 * What a snapshot saves of a history whose journals are still open: its stacks as they would stand were each of those
 * journals committed now, worked out by the same recording code a commit runs, on copies.
 */
import { createForks } from './forks';
import { createRecorder } from './recording';
import { createVersionClock } from './versionClock';
import type { Entry, HistoryLogger, Stacks } from './serialized';
import type { PendingCommit } from './journal';

const SILENT: HistoryLogger = { log: () => {}, warn: () => {} };

export interface ProjectOptions {
  /** Reads the clock, asked only for a commit with no time of its own. */
  now(): number;
  branching: boolean;
  limit: number;
  /** Whether the live history's coalescing run is still open, so a keyed commit folds into its top entry. */
  anchored: boolean;
}

/** What goes on top of the stacks, in order: a commit recorded as `record` records it, or an entry the stacks held,
 *  pushed back as it is. `at` is when the commit's edits were made; without it, the commit is stamped as made now. */
export type SaveStep = { commit: PendingCommit; at?: number } | { entry: Entry };

/** `stacks` with `steps` recorded on top of them, in order, as `record` would record each commit: pushed with ids from
 *  `stacks.nextEntryId`, or folded into the top entry under a shared `coalesceKey`; the redo stack retired or kept as a
 *  branch, and entries and branches past `limit` evicted. `stacks` is left as it was. */
export function projectCommits(stacks: Stacks, steps: readonly SaveStep[], options: ProjectOptions): Stacks {
  if (steps.length === 0) return stacks;
  const { now, branching, limit, anchored } = options;
  const undoStack: Entry[] = [...stacks.undoStack];
  // A fold rewrites the entry on top, which is the live history's own.
  if (undoStack.length > 0) undoStack[undoStack.length - 1] = { ...undoStack[undoStack.length - 1]! };
  const redoStack: Entry[] = [...stacks.redoStack];
  const forks = createForks({ undoStack, redoStack, branching, branchLimit: limit, onEvict: undefined, logger: SILENT });
  forks.replace({
    forks: new Map([...stacks.forks].map(([from, kept]) => [from, kept.map((branch) => [...branch])])),
    floorId: stacks.floorId,
  });
  const clock = createVersionClock();
  if (anchored) clock.bump(undefined, true);
  let saved: number | undefined, at: number | undefined;
  const recorder = createRecorder({
    undoStack, forks, clock, now: () => at ?? (saved ??= now()), coalesceWindowMs: 0, historyLimit: limit, logger: SILENT, writes: () => undefined,
    readSelection: () => undefined,
    applyBatch: () => { throw new Error('projectCommits: a commit applies nothing'); },
  });
  recorder.resumeIdsAt(stacks.nextEntryId);
  for (const step of steps) {
    if ('entry' in step) {
      recorder.pushEntry(step.entry);
      continue;
    }
    const { commit } = step;
    at = step.at;
    if (commit.sealsParent) clock.seal();
    recorder.record(commit.halves, commit.label, commit);
    // One commit never continues another's run: the journal saved first was suspended when the next one opened.
    clock.seal();
  }
  return { undoStack, redoStack, ...forks.state(), nextEntryId: recorder.nextEntryId() };
}
