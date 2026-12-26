/**
 * Applying ops against a history's adapter, all or none: a batch as it is pushed, and an entry's runs as a step
 * walks them.
 */
import type { Op } from './op';
import { textOf } from './textOf';
import { rollbackSkipCount, rollBack } from './rollback';
import { isPlain, movedRun, passMemory, type Run } from './runs';
import type { HistoryLogger } from './serialized';
import { logBatch, type WriteScope } from './writeLog';

export interface ApplyTrace {
  applied: Op[];
  recovered: boolean;
}

/** What a step did to one run. */
export interface SteppedRun {
  /** The run as recorded. */
  readonly run: Run;
  /** What it moved: the run without the ops that reported a no-op and the ones they stand for (`movedRun`). */
  readonly moved: Run;
  /** The indices, in the half the step ran (`baseOps` back, `forwardOps` forward) and in the order they ran, of the
   *  ops that changed something. Every other op of that half reported a no-op. */
  readonly at: readonly number[];
}

/** `ops` inverted, newest first. */
export const inverses = (ops: readonly Op[]): Op[] => ops.map((op) => op.invert()).reverse();

/** Build what a history applies ops through, against `adapter`; `writes` answers where it logs what it writes now. */
export function createApplier(adapter: unknown, logger: HistoryLogger, writes?: () => WriteScope | undefined) {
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

  /** Apply a batch or none of it, answering the indices of the ops that changed something. When putting back the
   *  ops before one that threw fails too, what is left of them is logged to `writes`, where a cancel finds it. */
  function applyBatch(ops: readonly Op[]): number[] {
    const trace: ApplyTrace = { applied: [], recovered: true };
    try {
      return applyOr(ops, (moved) => applyUnwinding(moved.map((i) => ops[i]!), true, trace), trace);
    } catch (err) {
      const scope = writes?.();
      if (!trace.recovered && scope) logBatch(scope, trace.applied);
      throw err;
    }
  }

  /** Apply `ops` as they are, in order, best-effort. */
  const replay = (ops: readonly Op[], trace: ApplyTrace): void => applyUnwinding(ops, false, trace);

  /** Take back the ops at `ks` of the half a step `back` or forward ran, given in the order they ran: newest first. */
  function undoNear(run: Run, back: boolean, ks: readonly number[], trace: ApplyTrace): void {
    replay([...ks].reverse().map((k) => (back ? run.baseOps[k]! : run.forwardOps[k]!.invert())), trace);
  }

  /** Put back a `repeated` run, whose pairs may name the wrong op. Taking back what ran is exact until it reaches an
   *  op the far half lacks; then only those are taken back and the far half replays, an op both halves hold only when
   *  the step reached it, so each lands once and in the far half's order. */
  function settleApart(run: Run, back: boolean, at: readonly number[], trace: ApplyTrace): void {
    const near = back ? run.baseOps : run.forwardOps;
    const far = back ? run.forwardOps : run.baseOps;
    const shared = new Set(far);
    const own = at.filter((k) => !shared.has(near[k]!));
    undoNear(run, back, own.length === 0 ? at : own, trace);
    if (own.length === 0) return;
    const half = new Set(near), reached = new Set(at.map((k) => near[k]!));
    applyUnwinding(far.filter((op) => !half.has(op) || reached.has(op)), !back, trace);
  }

  /** Put back what a step `back` or forward over `run` did, `at` being the indices, in the half it ran and in the
   *  order they ran, of the ops that changed something. Each moved op with no partner is taken back, newest first;
   *  then the far op `pairs` names for each other moved op replays, in the far half's order, with replay memory
   *  handed to it first and back after. No far op whose partner did not move replays. */
  function putBack(run: Run, back: boolean, at: readonly number[], trace: ApplyTrace): void {
    if (at.length === 0) return;
    if (run.repeated) return settleApart(run, back, at, trace);
    const { pairs } = run;
    const partnerOfBase = back && pairs ? new Map(pairs.map((j, i) => [j, i])) : undefined;
    const farOf = (k: number): number | undefined =>
      !pairs ? k : back ? partnerOfBase!.get(k) : pairs[k] ?? undefined;
    undoNear(run, back, at.filter((k) => farOf(k) === undefined), trace);
    const far = at.map(farOf).filter((k): k is number => k !== undefined).sort((a, b) => a - b);
    if (far.length === 0) return;
    const handed = new Set(back ? far : at);
    const pass = (towards: boolean): void =>
      unwinding('handing off replay memory', trace, () => { passMemory(run, towards, (i) => handed.has(i)); return true; });
    pass(back);
    if (back) replay(far.map((i) => run.forwardOps[i]!), trace);
    else replay([...far].reverse().map((j) => run.baseOps[j]!.invert()), trace);
    pass(!back);
  }

  /** Step `run`, putting it back when an op throws, and answer what it moved. */
  function stepRun(run: Run, back: boolean, trace: ApplyTrace): SteppedRun {
    const last = run.baseOps.length - 1;
    const ops = back ? inverses(run.baseOps) : run.forwardOps;
    const inHalf = (i: number): number => (back ? last - i : i);
    // A plain run's ops are their own partners: inverting the instances that ran takes back exactly what each did,
    // where replaying the far half would write what it recorded over what the step found.
    const moved = applyOr(ops, (done) => (isPlain(run)
      ? applyUnwinding(done.map((i) => ops[i]!), true, trace)
      : putBack(run, back, done.map(inHalf), trace)), trace);
    const at = moved.map(inHalf);
    return { run, moved: movedRun(run, back, at), at };
  }

  /** Step an entry's `runs` back or forward, all of them or none, and answer what each moved, in the order they were
   *  recorded. A throw puts back the run it came from and each one finished before it, and touches no other. */
  function steppedRuns(runs: readonly Run[], back: boolean, trace: ApplyTrace): SteppedRun[] {
    const done: SteppedRun[] = [];
    try {
      for (const run of back ? [...runs].reverse() : runs) done.push(stepRun(run, back, trace));
    } catch (err) {
      for (const { run, at } of [...done].reverse()) putBack(run, back, at, trace);
      throw err;
    }
    return back ? done.reverse() : done;
  }

  /** `steppedRuns`, answering only what each run moved. */
  function stepRuns(runs: readonly Run[], back: boolean, trace: ApplyTrace): Run[] {
    return steppedRuns(runs, back, trace).map((stepped) => stepped.moved);
  }

  return { applyBatch, stepRuns, steppedRuns, putBack };
}

export type Applier = ReturnType<typeof createApplier>;
