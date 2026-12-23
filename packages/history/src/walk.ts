/**
 * Stepping a history's stacks: moving entries between undo and redo, and
 * applying what each move takes.
 */
import type { Op } from './op';
import { textOf } from './textOf';
import type { Entry, HistoryLogger } from './serialized';
import type { HistorySelection, HistoryStep } from './historyTypes';
import { stepOf, type ApplyTrace, type createApplier } from './entryOps';
import { rollBack } from './rollback';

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
  applyAllOrNothing: ReturnType<typeof createApplier>;
  logger: HistoryLogger;
  /** Tells the history's listeners of a step. */
  report(step: HistoryStep): void;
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

/** After a step over the `ran` half of a coalesced entry, hand what each op's owner remembers of it to the op that
 *  stands for the same edit in the `next` half. An op both halves hold needs none. `paired` halves match by index;
 *  others by coalesce key, a repeated one in order, since a batch may list its keys in another order than the one it
 *  replaced. */
function passMemory(ran: readonly Op[], next: readonly Op[], paired: boolean): void {
  if (paired) {
    for (let i = 0; i < ran.length; i++) {
      const from = ran[i]!.replayMemory;
      if (from === undefined) continue;
      const to = next[i]!.replayMemory;
      if (to !== undefined && to !== from) from.pass(to);
    }
    return;
  }
  if (!ran.some((op) => op.replayMemory !== undefined)) return;
  const held = new Set(ran), both = new Set(next);
  const waiting = new Map<string, Op[]>();
  for (const op of next) {
    if (op.coalesceKey === undefined || held.has(op)) continue;
    const same = waiting.get(op.coalesceKey);
    if (same) same.push(op);
    else waiting.set(op.coalesceKey, [op]);
  }
  for (const op of ran) {
    if (op.coalesceKey === undefined || both.has(op)) continue;
    const to = waiting.get(op.coalesceKey)?.shift()?.replayMemory;
    if (to !== undefined) op.replayMemory?.pass(to);
  }
}

function invertEntry(entry: Entry): Op[] {
  return [...entry.baseOps].reverse().map((op) => op.invert());
}

/** Whether the halves pair op for op, so each op of one undoes a failed step over its partner in the other.
 *  A coalesced batch may list its keys in another order than the first, so position alone does not pair them,
 *  and a key two ops share names neither, so matching keys pair them only when no key repeats. */
function aligned(entry: Entry): boolean {
  const { forwardOps, baseOps } = entry;
  if (forwardOps.length !== baseOps.length) return false;
  if (baseOps.length === 1) return forwardOps[0]!.coalesceKey === baseOps[0]!.coalesceKey;
  const keys = new Set<string | undefined>();
  for (let i = 0; i < baseOps.length; i++) {
    const key = baseOps[i]!.coalesceKey;
    if (forwardOps[i]!.coalesceKey !== key || keys.has(key)) return false;
    keys.add(key);
  }
  return true;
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
  const { undoStack, redoStack, selection, applyAllOrNothing } = env;

  /** Copy on read: the caller's array is theirs to mutate. */
  function readSelection(): readonly string[] | undefined {
    return selection ? [...selection.get()] : undefined;
  }

  /** Apply what walking `entry` backwards takes, noting the selection it leaves. */
  function stepBack(entry: Entry, trace: ApplyTrace): boolean {
    const coalesced = entry.forwardOps !== entry.baseOps;
    const inverses = invertEntry(entry);
    const paired = coalesced && aligned(entry);
    const mutated = applyAllOrNothing(inverses, !coalesced ? undefined : paired
      ? { twins: [...entry.forwardOps].reverse(), inverted: false }
      : { from: [...entry.baseOps].reverse(), other: entry.forwardOps, inverted: false }, undefined, trace);
    return mutated && trace.applied.length === inverses.length;
  }

  /** Mirror of `stepBack`. */
  function stepForward(entry: Entry, trace: ApplyTrace): boolean {
    const coalesced = entry.forwardOps !== entry.baseOps;
    const paired = coalesced && aligned(entry);
    const mutated = applyAllOrNothing(entry.forwardOps, !coalesced ? undefined : paired
      ? { twins: entry.baseOps, inverted: true }
      : { from: entry.forwardOps, other: [...entry.baseOps].reverse(), inverted: true }, undefined, trace);
    return mutated && trace.applied.length === entry.forwardOps.length;
  }

  function applyMove(entry: Entry, into: Walked, back: boolean, recovering: boolean): void {
    const trace: ApplyTrace = { applied: [], recovered: true };
    try {
      const complete = back ? stepBack(entry, trace) : stepForward(entry, trace);
      if (recovering && !complete) into.recovered = false;
    } catch (err) {
      if (!trace.recovered) into.recovered = false;
      if (trace.applied.length > 0) {
        into.walked.push(entry);
        into.applied.push(trace.applied);
      }
      throw err;
    }
    into.walked.push(entry);
    into.applied.push(trace.applied);
  }

  /** Step until `n` entries are on the undo stack, recording each move in `into`. An entry changes
   *  stacks once its ops have applied and before handing off memory or restoring selection, so a throw from a hook
   *  leaves both stacks describing the state as it is, and `into` what moved. The selection is
   *  restored after the ops, so an entry that also carries a `setSelection`-style op can't overwrite it. */
  function walkTo(
    n: number, into: Walked, restore: ((ids: readonly string[]) => void) | null = selection ? (ids) => selection.set(ids) : null,
    recovering = false, postMoveFailed?: () => void,
  ): void {
    while (undoStack.length !== n) {
      const back = undoStack.length > n;
      const [source, destination] = back ? [undoStack, redoStack] : [redoStack, undoStack];
      const entry = source[source.length - 1];
      if (!entry) break;
      const leaving = restore ? readSelection() : undefined;
      applyMove(entry, into, back, recovering);
      source.pop();
      destination.push(entry);
      if (leaving) {
        if (back) entry.selectionAfter = leaving;
        else entry.selectionBefore = leaving;
      }
      try {
        if (entry.baseOps !== entry.forwardOps) {
          const [ran, next] = back ? [entry.baseOps, entry.forwardOps] : [entry.forwardOps, entry.baseOps];
          passMemory(ran, next, aligned(entry));
        }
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
   *  rethrow. A second throw on the way back is logged: the stacks still match
   *  the state, at whatever depth that walk reached. Both walks record into
   *  `into`, in the order they ran. */
  function walkOrReturn(n: number, into: Walked): void {
    const start = undoStack.length;
    const putBack = selection ? selectionsOnWay(undoStack, redoStack, n) : undefined;
    const initialSelection = readSelection();
    let postMoveFailed = false;
    try {
      walkTo(n, into, selection ? (ids) => selection.set(ids) : null, false, () => { postMoveFailed = true; });
    } catch (err) {
      if (postMoveFailed) throw err;
      try {
        rollBack(() => walkTo(start, into, null, true));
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
   *  partway through included. */
  function reported(kind: 'undo' | 'redo' | 'goto', walk: (into: Walked) => void): void {
    const start = undoStack.length;
    const into: Walked = { walked: [], applied: [], recovered: true };
    try {
      walk(into);
    } finally {
      if (undoStack.length !== start || !into.recovered) env.report(stepOf(kind, into.walked, into.applied));
    }
  }

  return { walkTo, walkOrReturn, reported, readSelection };
}
