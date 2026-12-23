/**
 * Applying ops against a history's adapter, all or none: a batch as it is pushed, and an entry's runs as a step
 * walks them.
 */
import type { Op } from './op';
import { textOf } from './textOf';
import { rollbackSkipCount, rollBack } from './rollback';
import { isAligned, isPlain, movedRun, passMemory, type Run } from './runs';
import type { HistoryLogger } from './serialized';

export interface ApplyTrace {
  applied: Op[];
  recovered: boolean;
}

/** `ops` inverted, newest first. */
export const inverses = (ops: readonly Op[]): Op[] => ops.map((op) => op.invert()).reverse();

/** Build what a history applies ops through, against `adapter`. */
export function createApplier(adapter: unknown, logger: HistoryLogger) {
  function apply(op: Op, trace?: ApplyTrace): boolean {
    const skips = rollbackSkipCount();
    const result = op.apply(adapter);
    if (result === false || result === 'noop' || rollbackSkipCount() !== skips) return false;
    trace?.applied.push(op);
    return true;
  }

  /** Run part of unwinding a failed step: the throw being unwound is the one the caller sees, so a second one is
   *  only logged. */
  function unwinding(of: string, trace: ApplyTrace | undefined, fn: () => boolean): void {
    try {
      if (!fn() && trace) trace.recovered = false;
    } catch (err) {
      if (trace) trace.recovered = false;
      logger.warn(`unwinding a failed step: ${of} threw: ${textOf(err)}`);
    }
  }

  /** Apply `ops`, or their inverses, newest first when `inverted`, best-effort while unwinding a failed step. */
  function applyUnwinding(ops: readonly Op[], inverted: boolean, trace?: ApplyTrace): void {
    rollBack(() => {
      for (const op of inverted ? [...ops].reverse() : ops) {
        unwinding(`op "${op.name ?? '?'}"`, trace, () => apply(inverted ? op.invert() : op, trace));
      }
    });
  }

  /** Apply `ops` in order and answer the indices of those that changed something: a `false` or `'noop'` is a silent
   *  no-op, and anything else a change. When one throws, `settle` puts back the ones before it and the throw
   *  propagates. */
  function applyOr(ops: readonly Op[], settle: (moved: number[]) => void, trace?: ApplyTrace): number[] {
    const moved: number[] = [];
    try {
      for (let i = 0; i < ops.length; i++) if (apply(ops[i]!, trace)) moved.push(i);
    } catch (err) {
      if (moved.length > 0) settle(moved);
      throw err;
    }
    return moved;
  }

  /** Apply a batch or none of it, answering the indices of the ops that changed something. */
  function applyBatch(ops: readonly Op[]): number[] {
    return applyOr(ops, (moved) => applyUnwinding(moved.map((i) => ops[i]!), true));
  }

  /** Put back a run whose halves do not pair by index, which a step ran `ops` of, `moved` of them changing something.
   *  Inverting what ran is exact until it reaches an op the far half lacks; then only those are inverted and the far
   *  half replays, an op both halves hold only when the step reached it, so each lands once and in the far half's
   *  order. */
  function settleApart(run: Run, back: boolean, ops: readonly Op[], moved: readonly number[], trace: ApplyTrace): void {
    const near = back ? [...run.baseOps].reverse() : run.forwardOps;
    const far = back ? run.forwardOps : run.baseOps;
    const shared = new Set(far);
    const own = moved.filter((i) => !shared.has(near[i]!));
    applyUnwinding((own.length === 0 ? moved : own).map((i) => ops[i]!), true, trace);
    if (own.length === 0) return;
    const half = new Set(near), reached = new Set(moved.map((i) => near[i]!));
    applyUnwinding(far.filter((op) => !half.has(op) || reached.has(op)), !back, trace);
  }

  /** Step `run`, putting it back when an op throws, and answer what it moved. */
  function stepRun(run: Run, back: boolean, trace: ApplyTrace): Run {
    const last = run.baseOps.length - 1;
    const ops = back ? inverses(run.baseOps) : run.forwardOps;
    const moved = applyOr(ops, (done) => {
      if (isPlain(run)) applyUnwinding(done.map((i) => ops[i]!), true, trace);
      else if (!isAligned(run)) settleApart(run, back, ops, done, trace);
      else if (back) applyUnwinding(done.map((i) => run.forwardOps[last - i]!).reverse(), false, trace);
      else applyUnwinding(done.map((i) => run.baseOps[i]!), true, trace);
    }, trace);
    return movedRun(run, back, back ? moved.map((i) => last - i) : moved);
  }

  /** Take back a run a failed step had finished, by its other half. */
  function returnRun(run: Run, back: boolean, trace: ApplyTrace): void {
    const pass = (towards: boolean) => unwinding('handing off replay memory', trace, () => { passMemory(run, towards); return true; });
    pass(back);
    if (back) applyUnwinding(run.forwardOps, false, trace);
    else applyUnwinding(run.baseOps, true, trace);
    pass(!back);
  }

  /** Step an entry's `runs` back or forward, all of them or none, and answer what each moved, in the order they were
   *  recorded. A throw puts back the run it came from and each one finished before it, and touches no other. */
  function stepRuns(runs: readonly Run[], back: boolean, trace: ApplyTrace): Run[] {
    const done: Run[] = [];
    try {
      for (const run of back ? [...runs].reverse() : runs) done.push(stepRun(run, back, trace));
    } catch (err) {
      for (const run of done.reverse()) returnRun(run, back, trace);
      throw err;
    }
    return back ? done.reverse() : done;
  }

  return { applyBatch, stepRuns };
}

export type Applier = ReturnType<typeof createApplier>;
