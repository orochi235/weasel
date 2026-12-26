/**
 * What a journal, and every journal opened inside it, wrote to the adapter, in the order it was written: what a
 * cancel takes back, whichever of them made it and whatever their stacks hold since.
 */
import type { Op } from './op';
import { inverses, type Applier } from './replay';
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

/** Log a step of `entry`, `runs` being what it moved. A step that undoes the last write exactly, the same entry's ops
 *  the other way, removes that write instead, so a session of undo and redo does not grow its log for nothing. */
export function logStep(scope: WriteScope, runs: readonly Run[], back: boolean, entry?: Entry): void {
  if (!runs.some((run) => run.forwardOps.length + run.baseOps.length > 0)) return;
  const { log } = scope;
  const last = log[log.length - 1];
  if (entry && last?.scope === scope && last.back !== back && (last.entry ?? last.of) === entry && sameRuns(last.runs, runs)) {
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

/** Take back, newest first, every write made in `scope` or inside it, then run `after`, and answer what moved. When
 *  either throws, the writes taken back are made again and the throw propagates, with the log as it was. */
export function takeBack(scope: WriteScope, stepRuns: Applier['stepRuns'], after: () => void, logger: HistoryLogger): TakenBack {
  const { log } = scope;
  const taken: { at: number; runs: readonly Run[]; back: boolean; scope: WriteScope; entry: Entry | undefined }[] = [];
  const step = (runs: readonly Run[], back: boolean, done?: (moved: readonly Run[]) => void): void => {
    const moved = stepRuns(runs, back, { applied: [], recovered: true });
    done?.(moved);
    for (const run of runs) passMemory(run, back);
  };
  try {
    for (let at = log.length - 1; at >= 0; at--) {
      const { scope: made, runs, back, entry, of } = log[at]!;
      if (isInside(made, scope)) step(runs, !back, (moved) => taken.push({ at, runs: moved, back: !back, scope: made, entry: entry ?? of }));
    }
    after();
  } catch (err) {
    rollBack(() => {
      for (const { at } of taken.reverse()) {
        try {
          // As logged, not as taken back: an op that found nothing to take back here still wrote the later value.
          step(log[at]!.runs, log[at]!.back);
        } catch (again) {
          logger.warn(`cancel: making an edit again after a throw threw: ${textOf(again)}`);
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
