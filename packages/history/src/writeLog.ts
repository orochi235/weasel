/**
 * What a journal, and every journal opened inside it, wrote to the adapter, in the order it was written: what a
 * cancel takes back, whichever of them made it and whatever their stacks hold since.
 */
import type { Op } from './op';
import { inverses, type Applier, type SteppedRun } from './replay';
import { rollBack } from './rollback';
import { coalescedRun, pairedRun, passMemory, plainRun, type Run } from './runs';
import type { Entry, HistoryLogger } from './serialized';
import { textOf } from './textOf';

/** One write: `runs` stepped forward, or back. It holds only the ops that changed something. */
export interface Write {
  scope: WriteScope;
  runs: readonly Run[];
  back: boolean;
  /** The entry whose push or coalesce it was, which a coalesce right after extends. */
  entry?: Entry;
  /** The entry an undo or a redo stepped, which a step of it back the other way cancels. */
  of?: Entry;
}

/** One journal's part of the log it shares with the journals around it. */
export interface WriteScope {
  readonly log: Write[];
  /** The scope of the journal it was opened inside. */
  readonly within: WriteScope | undefined;
  /** The entry its journal's commit recorded on the history it was opened on, once it has. */
  committedAs?: Entry;
}

export function openScope(within: WriteScope | undefined): WriteScope {
  return { log: within?.log ?? [], within };
}

/** Drop the log once the outermost journal it belongs to closes; before that the ones around it still need it. */
export function closeScope({ log, within }: WriteScope): void {
  if (!within) log.length = 0;
}

export function isInside(scope: WriteScope, outer: WriteScope): boolean {
  for (let at: WriteScope | undefined = scope; at; at = at.within) if (at === outer) return true;
  return false;
}

/** Whether anything written in `scope` or inside it is still logged, so a take-back of it would move something. */
export function wroteIn(scope: WriteScope): boolean {
  return scope.log.some((w) => isInside(w.scope, scope));
}

/** Every op written forward in `scope` or inside it and still logged: what changed something, of the ops its entries
 *  hold. */
export function changedIn(scope: WriteScope): Set<Op> {
  const changed = new Set<Op>();
  for (const w of scope.log) {
    if (w.back || !isInside(w.scope, scope)) continue;
    for (const run of w.runs) for (const op of run.forwardOps) changed.add(op);
  }
  return changed;
}

/** Log `ops`, which have just run and all changed something; `entry` when a push or a coalesce made it. Answers the
 *  record, so a caller that learns its entry only later can name it with `nameEntry`. */
export function logBatch(scope: WriteScope, ops: readonly Op[], entry?: Entry): object | undefined {
  if (ops.length === 0) return undefined;
  const write: Write = { scope, runs: [plainRun(ops)], back: false, ...(entry ? { entry } : {}) };
  scope.log.push(write);
  return write;
}

/** Name `entry` as the one the write `logBatch` answered was recorded in. */
export function nameEntry(write: object | undefined, entry: Entry | undefined): void {
  if (write && entry) (write as Write).entry = entry;
}

/** The ops `runs` stepped `back` or forward apply, in the order they apply. */
export function steppedOps(runs: readonly Run[], back: boolean): Op[] {
  return back ? [...runs].reverse().flatMap((run) => inverses(run.baseOps)) : runs.flatMap((run) => [...run.forwardOps]);
}

/** Whether two lists of runs hold the same ops, in the same places. */
function sameRuns(a: readonly Run[], b: readonly Run[]): boolean {
  const same = (x: readonly Op[], y: readonly Op[]): boolean => x.length === y.length && x.every((op, i) => op === y[i]);
  return a.length === b.length && a.every((run, i) => same(run.forwardOps, b[i]!.forwardOps) && same(run.baseOps, b[i]!.baseOps));
}

/** Log a step of `entry`, `runs` being what it moved. An undo of the last write, when that write was the same entry's
 *  ops forward, removes that write instead, so a session of undo and redo does not grow its log for nothing. A redo
 *  never removes an undo: one left in the log had a write after the entry's own, which may have changed what the undo
 *  found, so the redo need not put back what the undo replaced. */
export function logStep(scope: WriteScope, runs: readonly Run[], back: boolean, entry?: Entry): void {
  if (!runs.some((run) => run.forwardOps.length + run.baseOps.length > 0)) return;
  const { log } = scope;
  const last = log[log.length - 1];
  if (entry && back && last?.scope === scope && !last.back && (last.entry ?? last.of) === entry && sameRuns(last.runs, runs)) {
    log.pop();
    return;
  }
  log.push({ scope, runs, back, ...(entry ? { of: entry } : {}) });
}

/** Log a batch of `ops`, `moved` of which changed something, that has just coalesced into `entry`: as part of its last
 *  write when nothing was written since, so a long run stays one record. */
export function logCoalesce(scope: WriteScope, entry: Entry, ops: readonly Op[], moved: readonly Op[]): void {
  const last = scope.log[scope.log.length - 1];
  const run = last?.entry === entry ? last.runs[0] : undefined;
  const extended = run && extendedRun(run, ops, moved);
  if (extended) last!.runs = [extended];
  else logBatch(scope, moved, entry);
}

/** `run` once a batch has replaced what it wrote. Its base half gains the batch's first write to a key that had only
 *  reported no-ops, last, as it was made. Undefined when repeated keys leave no telling which op that is. */
function extendedRun(run: Run, ops: readonly Op[], moved: readonly Op[]): Run | undefined {
  if (moved.length === ops.length && run.forwardOps.length === ops.length) return coalescedRun(run, ops);
  const keys = new Set(run.baseOps.map((op) => op.coalesceKey));
  if (new Set(ops.map((op) => op.coalesceKey)).size < ops.length || keys.size < run.baseOps.length) return undefined;
  const first = moved.filter((op) => !keys.has(op.coalesceKey));
  for (const op of first) keys.add(op.coalesceKey);
  return pairedRun(ops.filter((op) => keys.has(op.coalesceKey)), first.length > 0 ? [...run.baseOps, ...first] : run.baseOps);
}

/** What a take-back moved: for each write it took back, newest first, the runs it stepped and which way, the scope
 *  that made the write, and the entry it was of, when it names one. */
export type TakenBack = readonly {
  readonly runs: readonly Run[]; readonly back: boolean; readonly scope: WriteScope; readonly entry: Entry | undefined;
}[];

/** Make again what a take-back's step `back` or forward over `run` did, `at` being the indices, in the half it ran
 *  and in the order they ran, of the ops that changed something: exactly in reverse, op by op. An op that moved is
 *  made again as logged, through `putBack`, which follows the run's pairs and hands replay memory over. An op that
 *  reported a no-op found the state already holding what it writes, so the same take-back op runs again at its place,
 *  rather than the logged one, which would write over what came after. */
function remake(applier: Applier, run: Run, back: boolean, at: readonly number[], logger: HistoryLogger): void {
  const n = run.baseOps.length;
  const order = back ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
  const moved = new Set(at);
  const trace = { applied: [], recovered: true };
  let segment: number[] = [];
  const flush = (): void => {
    // Given newest first; putBack takes them in the order they ran.
    if (segment.length > 0) applier.putBack(run, back, segment.reverse(), trace);
    segment = [];
  };
  for (const k of [...order].reverse()) {
    if (moved.has(k)) {
      segment.push(k);
      continue;
    }
    flush();
    try {
      applier.applyBatch([back ? run.baseOps[k]!.invert() : run.forwardOps[k]!]);
    } catch (again) {
      logger.warn(`cancel: running a take-back again after a throw threw: ${textOf(again)}`);
    }
  }
  flush();
  passMemory(run, !back);
}

/** Take back, newest first, every write made in `scope` or inside it, then run `after`, and answer what moved. When
 *  either throws, what the take-back did is made again, exactly in reverse (`remake`), and the throw propagates, with
 *  the log as it was. */
export function takeBack(scope: WriteScope, applier: Applier, after: () => void, logger: HistoryLogger): TakenBack {
  const { log } = scope;
  const taken: {
    at: number; runs: readonly Run[]; back: boolean; scope: WriteScope; entry: Entry | undefined; stepped: readonly SteppedRun[];
  }[] = [];
  try {
    for (let at = log.length - 1; at >= 0; at--) {
      const { scope: made, runs, back, entry, of } = log[at]!;
      if (!isInside(made, scope)) continue;
      const stepped = applier.steppedRuns(runs, !back, { applied: [], recovered: true });
      taken.push({ at, runs: stepped.map((s) => s.moved), back: !back, scope: made, entry: entry ?? of, stepped });
      for (const run of runs) passMemory(run, !back);
    }
    after();
  } catch (err) {
    rollBack(() => {
      for (const { back, stepped } of [...taken].reverse()) {
        // The runs in the reverse of the order the take-back stepped them.
        for (const { run, at } of back ? stepped : [...stepped].reverse()) {
          try {
            remake(applier, run, back, at, logger);
          } catch (again) {
            logger.warn(`cancel: making an edit again after a throw threw: ${textOf(again)}`);
          }
        }
      }
    });
    throw err;
  }
  if (!scope.within) return taken;
  // A write still last leaves with its record; one with a later write over it stays, and taking it back is one more.
  let last = true;
  for (const { at, runs, back, entry } of taken) {
    last &&= at === log.length - 1;
    if (last) log.pop();
    else logStep(scope.within, runs, back, entry);
  }
  return taken;
}
