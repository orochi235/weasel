/**
 * Adding to a history's undo stack: applying a batch and pushing it as an
 * entry or coalescing it into the top one, and recording ops that already
 * ran. Owns the id the next entry takes.
 */
import type { Op } from './op';
import { coalesceEntry, foldEntry, recordedOps, sameCoalesceKeys, stepOf } from './entryOps';
import type { Applier } from './replay';
import type { Halves } from './runs';
import { logBatch, logCoalesce, nameEntry, type WriteScope } from './writeLog';
import { entryTouchedIds, touchedIdsOf, type Entry, type HistoryLogger } from './serialized';
import type { Forks } from './forks';
import type { VersionClock } from './versionClock';
import type { HistoryStep, RecordEntryOptions } from './historyTypes';
import { textOf } from './textOf';

export interface RecorderEnv {
  undoStack: Entry[];
  forks: Pick<Forks, 'forkPoint' | 'retireRedo' | 'evictPast' | 'takeEvictions'>;
  clock: VersionClock;
  applyBatch: Applier['applyBatch'];
  readSelection(): readonly string[] | undefined;
  now(): number;
  coalesceWindowMs: number | (() => number);
  historyLimit: number;
  logger: HistoryLogger;
  /** Where the history logs what it writes now: a journal's history always, a base history while a session is open. */
  writes(): WriteScope | undefined;
}

function coalesceStep(top: Entry, applied: readonly Op[]): HistoryStep {
  return { kind: 'coalesce', entries: [{ id: top.id, label: top.label, ops: top.forwardOps, baseOps: top.baseOps, applied }] };
}

/** `applied` is what changed something: an op that reported a no-op stays in the entry, for replay, but did not apply. */
function pushStep(entry: Entry, retired: readonly Entry[], applied: readonly Op[]): HistoryStep {
  const step = stepOf('push', [entry], [applied]);
  return retired.length > 0 ? { ...step, retired: stepOf('push', retired).entries } : step;
}

/** A new entry of `ops` pushed once, its two halves the same. */
function plainEntry(id: number, ops: Op[], label: string, timestamp: number, selectionBefore: readonly string[] | undefined): Entry {
  return {
    id, forwardOps: ops, baseOps: ops, label, timestamp, pushes: 1, touchedIds: touchedIdsOf(ops),
    ...(selectionBefore ? { selectionBefore } : {}),
  };
}

/** A new entry of ops recorded together, `at` that time. */
export function entryOf(
  id: number, { forwardOps, baseOps, runs }: Halves, label: string, at: number,
  { selectionBefore, coalesceKey }: Pick<RecordEntryOptions, 'selectionBefore' | 'coalesceKey'>,
): Entry {
  return {
    id, forwardOps, baseOps, ...(runs ? { runs } : {}), label, timestamp: at, pushes: 1,
    touchedIds: entryTouchedIds(forwardOps, baseOps),
    ...(selectionBefore ? { selectionBefore: [...selectionBefore] } : {}),
    ...(coalesceKey !== undefined ? { coalesceKey } : {}),
  };
}

export function createRecorder(env: RecorderEnv) {
  const { undoStack, forks, clock, applyBatch, readSelection, now, coalesceWindowMs, historyLimit, logger } = env;
  let nextEntryId = 1;

  /** Coalesce eligibility: inside the window, which a clock set back since (a machine waking to a corrected
   *  time) is not, and the same keys. Matched by multiset rather than position so a multi-id selection can
   *  re-emit ops in any order between batches without breaking the merge. */
  function canCoalesce(top: Entry, incoming: Op[], at: number): boolean {
    const windowMs = windowAt(), gap = at - top.timestamp;
    if (!(windowMs > 0) || top.coalesceKey !== undefined || !clock.anchored() || !(gap >= 0 && gap <= windowMs)) return false;
    return sameCoalesceKeys(top.forwardOps, incoming);
  }

  /** The coalesce window now. A window function that throws merges nothing: by the time it is read the ops have
   *  written, and the edit must still be recorded, as its own entry. */
  function windowAt(): number {
    if (typeof coalesceWindowMs !== 'function') return coalesceWindowMs;
    try {
      return coalesceWindowMs();
    } catch (err) {
      logger.warn(`coalesceWindowMs threw, so this edit starts an entry of its own: ${textOf(err)}`);
      return 0;
    }
  }

  /** Push `entry`, retiring the redo stack and evicting past the limit, and open the coalesce window when
   *  `anchor` asks. */
  function push(entry: Entry, anchor: boolean, applied: readonly Op[] = entry.forwardOps): void {
    const at = forks.forkPoint();
    undoStack.push(entry);
    const retired = forks.retireRedo(at);
    forks.evictPast(historyLimit);
    clock.bump(clock.observed() ? pushStep(entry, retired, applied) : undefined, anchor, forks.takeEvictions());
  }

  function pushOrCoalesce(applied: Op[], label: string, owned = false): void {
    if (applied.length === 0) return;
    const selectionBefore = readSelection();
    // Read before anything writes, so a clock that throws leaves the document as it was.
    const at = now();
    const moved = applyBatch(applied);
    const { ops, changed } = recordedOps(applied, moved, owned);
    if (moved.length === 0) {
      // Every op reported `false`/`'noop'`. Skip the push so undo stays
      // tied to real state changes. Surfaced through the kit's debug
      // flag so the upstream caller can consider avoiding the dispatch
      // entirely. Hidden by default; enable via
      // `localStorage.setItem('weasel.debug', '1')`.
      logger.warn(
        `'${label}' batch was a no-op — every op reported false/'noop'. ` +
        `Skipping the undo entry; consider gating the dispatch upstream to avoid the wasted work.`,
      );
      return;
    }
    if (ops.length === 0) return;
    const top = undoStack[undoStack.length - 1];
    if (top && canCoalesce(top, ops, at)) {
      coalesceEntry(top, ops, at);
      const writes = env.writes();
      if (writes) logCoalesce(writes, top, ops, changed);
      // No dropRedo() here: the anchor only survives until the stack is
      // stepped, and every step clears it, so a live anchor implies an empty
      // redo stack.
      logger.log(`coalesce '${label}' into entry id=${top.id} (${ops.length} ops)`);
      clock.bump(clock.observed() ? coalesceStep(top, changed) : undefined, true);
      return;
    }
    logger.log(`push '${label}' (${ops.length} ops)`);
    const entry = plainEntry(nextEntryId++, ops, label, at, selectionBefore);
    const writes = env.writes();
    if (writes) logBatch(writes, changed, entry);
    push(entry, true, changed);
  }

  /** `record` for ops that wrote to the adapter just now, outside the history. */
  function recordRan(ran: Op[], label: string, options?: RecordEntryOptions): void {
    const { ops } = recordedOps(ran, undefined, false);
    if (ops.length === 0) return;
    if (options?.coalesceByOpKeys && options.coalesceKey === undefined) return void recordAsPushed(ops, label, options);
    // Read before the ops are logged, so a record that throws can be made again.
    const at = now();
    const writes = env.writes();
    // Logged before the push, which listeners hear and may write after; named once the entry is known.
    const write = writes && logBatch(writes, ops);
    record({ forwardOps: ops, baseOps: ops }, label, at, options, ops, (entry) => nameEntry(write, entry));
  }

  /** Record ops that already ran under the rule a push of them follows: folded into the top entry when
   *  `canCoalesce` allows, else pushed with the coalesce window open. */
  function recordAsPushed(ops: Op[], label: string, options: RecordEntryOptions): void {
    const at = now();
    const top = undoStack[undoStack.length - 1];
    if (top && canCoalesce(top, ops, at)) {
      coalesceEntry(top, ops, at);
      const writes = env.writes();
      if (writes) logCoalesce(writes, top, ops, ops);
      logger.log(`coalesce recorded '${label}' into entry id=${top.id} (${ops.length} ops)`);
      clock.bump(clock.observed() ? coalesceStep(top, ops) : undefined, true);
      return;
    }
    const entry = plainEntry(nextEntryId++, ops, label, at, options.selectionBefore && [...options.selectionBefore]);
    const writes = env.writes();
    if (writes) logBatch(writes, ops, entry);
    push(entry, true);
  }

  /** Record ops that already ran and any log already holds, as made `at` that time, folding them into the top entry when it
   *  carries the same `coalesceKey` and the window is still open. `recorded` hears the entry that holds them, before
   *  any listener does. */
  function record(
    { forwardOps, baseOps, runs }: Halves, label: string, at: number, options: RecordEntryOptions = {}, applied: readonly Op[] = forwardOps,
    recorded?: (entry: Entry) => void,
  ): void {
    if (forwardOps.length === 0) return;
    const key = options.coalesceKey;
    const top = undoStack[undoStack.length - 1];
    if (key !== undefined && top?.coalesceKey === key && clock.anchored()) {
      foldEntry(top, { forwardOps, baseOps, ...(runs ? { runs } : {}) }, at);
      recorded?.(top);
      clock.bump(clock.observed() ? coalesceStep(top, applied) : undefined, true);
      return;
    }
    const entry = entryOf(nextEntryId++, { forwardOps, baseOps, ...(runs ? { runs } : {}) }, label, at, options);
    recorded?.(entry);
    push(entry, key !== undefined, applied);
  }

  return {
    pushOrCoalesce,
    /** Push an entry made elsewhere, as it is: a save that reorders entries puts one back this way. */
    pushEntry: (entry: Entry): void => push(entry, false),
    record,
    recordRan,
    nextEntryId: () => nextEntryId,
    /** Hand out the next id, for an entry made outside a push. */
    takeId: () => nextEntryId++,
    /** Continue numbering from `id`, as a restored snapshot does, never reusing an id already handed out. */
    resumeIdsAt(id: number): void {
      nextEntryId = Math.max(nextEntryId, id);
    },
  };
}
