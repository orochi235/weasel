/**
 * Stepping a history's stacks: moving entries between undo and redo, and
 * applying what each move takes.
 */
import type { Op } from './op';
import { passMemory, runsOf, type Run } from './runs';
import type { Applier, ApplyTrace } from './replay';
import { textOf } from './textOf';
import type { Entry, HistoryLogger } from './serialized';
import type { HistorySelection, HistoryStep } from './historyTypes';
import { stepOf } from './entryOps';
import { rollBack } from './rollback';
import { holdingSkips } from './heldSkips';
import { logBatch, logStep, type WriteScope } from './writeLog';

/** The entries a walk moved, in the order moved, and what it applied for each. */
export interface Walked {
  walked: Entry[];
  applied: Op[][];
  recovered: boolean;
}

export interface WalkEnv {
  undoStack: Entry[];
  redoStack: Entry[];
  selection: HistorySelection | undefined;
  stepRuns: Applier['stepRuns'];
  logger: HistoryLogger;
  /** Where the history logs what it writes now. */
  writes(): WriteScope | undefined;
  /** Tells the history's listeners of a step. */
  report(step: HistoryStep): void;
  /** Runs `fn` once every step reported so far has been heard. */
  later(fn: () => void): void;
}

/** The selections each entry a walk from the stacks' depth to `n` would cross holds now, and a way to put them back. */
function selectionsOnWay(undoStack: Entry[], redoStack: Entry[], n: number): () => void {
  const start = undoStack.length;
  const crossed = n < start ? undoStack.slice(n) : redoStack.slice(Math.max(0, redoStack.length - (n - start)));
  const held = crossed.map(({ selectionBefore, selectionAfter }) => ({ selectionBefore, selectionAfter }));
  return () => crossed.forEach((entry, i) => {
    const { selectionBefore, selectionAfter } = held[i]!;
    if (selectionBefore) entry.selectionBefore = selectionBefore;
    else delete entry.selectionBefore;
    if (selectionAfter) entry.selectionAfter = selectionAfter;
    else delete entry.selectionAfter;
  });
}

function restoreAfterRecovery(
  selection: HistorySelection | undefined, ids: readonly string[] | undefined, into: Walked, logger: HistoryLogger,
): void {
  if (!selection || !ids || into.walked.length === 0) return;
  try {
    selection.set(ids);
  } catch (err) {
    into.recovered = false;
    logger.warn(`goto: restoring selection threw: ${textOf(err)}`);
  }
}

export function createWalk(env: WalkEnv) {
  const { undoStack, redoStack, selection, stepRuns } = env;

  /** Copy on read: the caller's array is theirs to mutate. */
  function readSelection(): readonly string[] | undefined {
    return selection ? [...selection.get()] : undefined;
  }

  /** Step `runs` of `entry` `back` or forward, log what moved, and record it in `into`; answer what moved. A recovering
   *  step that moves less than all of `runs` leaves `into` unrecovered. When the step throws and putting it back
   *  fails too, what is left of it is logged as written, where a cancel finds it. */
  function applyMove(entry: Entry, runs: readonly Run[], into: Walked, back: boolean, recovering: boolean): Run[] {
    const trace: ApplyTrace = { applied: [], recovered: true };
    let moved: Run[];
    try {
      moved = stepRuns(runs, back, trace);
      const writes = env.writes();
      if (writes) logStep(writes, moved, back, entry);
      if (recovering && trace.applied.length !== runs.reduce((n, run) => n + (back ? run.baseOps : run.forwardOps).length, 0)) {
        into.recovered = false;
      }
    } catch (err) {
      if (!trace.recovered) {
        into.recovered = false;
        const writes = env.writes();
        if (writes) logBatch(writes, trace.applied);
      }
      if (trace.applied.length > 0) {
        into.walked.push(entry);
        into.applied.push(trace.applied);
      }
      throw err;
    }
    into.walked.push(entry);
    into.applied.push(trace.applied);
    return moved;
  }

  /** Step until `n` entries are on the undo stack, recording each move in `into`. An entry changes
   *  stacks once its ops have applied and before handing off memory or restoring selection, so a throw from a hook
   *  leaves both stacks describing the state as it is, and `into` what moved. The selection is
   *  restored after the ops, so an entry that also carries a `setSelection`-style op can't overwrite it. `moves`
   *  holds what each entry's step moved: filled as it goes, or, `recovering`, read to step only that back. */
  function walkTo(
    n: number, into: Walked, restore: ((ids: readonly string[]) => void) | null = selection ? (ids) => selection.set(ids) : null,
    recovering = false, postMoveFailed?: () => void, moves?: Map<Entry, readonly Run[]>,
  ): void {
    while (undoStack.length !== n) {
      const back = undoStack.length > n;
      const [source, destination] = back ? [undoStack, redoStack] : [redoStack, undoStack];
      const entry = source[source.length - 1];
      if (!entry) break;
      const leaving = restore ? readSelection() : undefined;
      const runs = (recovering ? moves?.get(entry) : undefined) ?? runsOf(entry);
      const moved = applyMove(entry, runs, into, back, recovering);
      if (!recovering) moves?.set(entry, moved);
      source.pop();
      destination.push(entry);
      if (leaving) {
        if (back) entry.selectionAfter = leaving;
        else entry.selectionBefore = leaving;
      }
      try {
        entry.runs?.forEach((run) => passMemory(run, back));
        const target = back ? entry.selectionBefore : entry.selectionAfter;
        if (target) restore?.(target);
      } catch (err) {
        postMoveFailed?.();
        throw err;
      }
    }
  }

  /** Walk to `n`, or, when that throws, back to where the walk began rather
   *  than stopping partway, with each entry's selections as they were, and
   *  rethrow. The walk back steps only what each entry's step moved, so it
   *  replays nothing the walk out skipped. A second throw on the way back is
   *  logged: the stacks still match the state, at whatever depth that walk
   *  reached. Both walks record into `into`, in the order they ran. */
  function walkOrReturn(n: number, into: Walked): void {
    const start = undoStack.length;
    const putBack = selection ? selectionsOnWay(undoStack, redoStack, n) : undefined;
    const initialSelection = readSelection();
    let postMoveFailed = false;
    const moves = new Map<Entry, readonly Run[]>();
    try {
      walkTo(n, into, selection ? (ids) => selection.set(ids) : null, false, () => { postMoveFailed = true; }, moves);
    } catch (err) {
      if (postMoveFailed) throw err;
      try {
        rollBack(() => walkTo(start, into, null, true, undefined, moves));
      } catch (back) {
        into.recovered = false;
        env.logger.warn(`goto: returning to depth ${start} threw: ${textOf(back)}`);
      } finally {
        putBack?.();
        restoreAfterRecovery(selection, initialSelection, into, env.logger);
      }
      throw err;
    }
  }

  /** Run a walk and report what it applied whenever it leaves the stacks somewhere new, a throw
   *  partway through included; the skips it met are delivered after that. */
  function reported(kind: 'undo' | 'redo' | 'goto', walk: (into: Walked) => void): void {
    holdingSkips(() => {
      const start = undoStack.length;
      const into: Walked = { walked: [], applied: [], recovered: true };
      try {
        walk(into);
      } finally {
        if (undoStack.length !== start || !into.recovered) env.report(stepOf(kind, into.walked, into.applied));
      }
    }, env.later);
  }

  return { walkTo, walkOrReturn, reported, readSelection };
}
