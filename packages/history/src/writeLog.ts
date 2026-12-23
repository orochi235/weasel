/**
 * What a journal, and every journal opened inside it, wrote to the adapter, in the order it was written: what a
 * cancel takes back, whichever of them made it and whatever their stacks hold since.
 */
import type { Op } from './op';
import type { Applier } from './replay';
import { rollBack } from './rollback';
import { coalescedRun, pairedRun, passMemory, plainRun, type Run } from './runs';
import type { Entry, HistoryLogger } from './serialized';
import { textOf } from './textOf';

/** One write: `runs` stepped forward, or back. It holds only the ops that changed something. */
interface Write {
  scope: WriteScope;
  runs: readonly Run[];
  back: boolean;
  /** The entry whose push or coalesce it was, which a coalesce right after extends. */
  entry?: Entry;
}

/** One journal's part of the log it shares with the journals around it. */
export interface WriteScope {
  readonly log: Write[];
  /** The scope of the journal it was opened inside. */
  readonly within: WriteScope | undefined;
}

export function openScope(within: WriteScope | undefined): WriteScope {
  return { log: within?.log ?? [], within };
}

/** Drop the log once the outermost journal it belongs to closes; before that the ones around it still need it. */
export function closeScope({ log, within }: WriteScope): void {
  if (!within) log.length = 0;
}

function isInside(scope: WriteScope, outer: WriteScope): boolean {
  for (let at: WriteScope | undefined = scope; at; at = at.within) if (at === outer) return true;
  return false;
}

/** Log `ops`, which have just run and all changed something; `entry` when a push or a coalesce made it. */
export function logBatch(scope: WriteScope, ops: readonly Op[], entry?: Entry): void {
  if (ops.length > 0) scope.log.push({ scope, runs: [plainRun(ops)], back: false, ...(entry ? { entry } : {}) });
}

/** Log an entry's step, `runs` being what it moved. */
export function logStep(scope: WriteScope, runs: readonly Run[], back: boolean): void {
  if (runs.some((run) => run.forwardOps.length + run.baseOps.length > 0)) scope.log.push({ scope, runs, back });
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

/** Take back, newest first, every write made in `scope` or inside it, then run `after`. When either throws, the writes
 *  taken back are made again and the throw propagates, with the log as it was. */
export function takeBack(scope: WriteScope, stepRuns: Applier['stepRuns'], after: () => void, logger: HistoryLogger): void {
  const { log } = scope;
  const taken: { at: number; runs: readonly Run[]; back: boolean }[] = [];
  const step = (runs: readonly Run[], back: boolean, done?: (moved: readonly Run[]) => void): void => {
    const moved = stepRuns(runs, back, { applied: [], recovered: true });
    done?.(moved);
    for (const run of runs) passMemory(run, back);
  };
  try {
    for (let at = log.length - 1; at >= 0; at--) {
      const { scope: made, runs, back } = log[at]!;
      if (isInside(made, scope)) step(runs, !back, (moved) => taken.push({ at, runs: moved, back: !back }));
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
  if (!scope.within) return;
  // A write still last leaves with its record; one with a later write over it stays, and taking it back is one more.
  let last = true;
  for (const { at, runs, back } of taken) {
    last &&= at === log.length - 1;
    if (last) log.pop();
    else logStep(scope.within, runs, back);
  }
}
