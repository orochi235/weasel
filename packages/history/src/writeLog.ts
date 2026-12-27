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
  /** The open journal, session, or base history it belongs to: a scope that closes hands its writes to the one it was
   *  opened in, so `entry` and `of` are always entries of this scope's own history. */
  scope: WriteScope;
  runs: readonly Run[];
  back: boolean;
  /** The entry it is part of: the push, coalesce, or journal's commit that recorded it. A committed journal's undo is
   *  `back` and part of its entry all the same. */
  entry?: Entry;
  /** The entry an undo or a redo stepped, which a step of it back the other way cancels. */
  of?: Entry;
  /** What it was called in a journal since closed that left no entry holding it. */
  label?: string;
  /** A clear or restore has since replaced the stacks, so a save leaves it out; the open session that made it still
   *  takes it back. */
  cleared?: true;
  /** One of a journal's that closed leaving no entry: together its writes cancel out. */
  spent?: true;
  /** It was made before the open session began. Nothing written since changes or removes it, so a discard finds the
   *  session's writes whole, in whichever scope they were made. */
  before?: true;
}

/** One journal's part of the log it shares with the journals around it. */
export interface WriteScope {
  readonly log: Write[];
  /** The scope of the journal it was opened inside. */
  readonly within: WriteScope | undefined;
  /** It is a session's, whose entries are those of the history it was opened on. */
  readonly session: boolean;
  /** The scope of the session open on this base history. */
  recording?: WriteScope;
}

export function openScope(within: WriteScope | undefined): WriteScope {
  return { log: within?.log ?? [], within, session: false };
}

/** Open the scope of a session on the base history `base` logs for, marking what is written already as made before. */
export function openSessionScope(base: WriteScope): WriteScope {
  const scope: WriteScope = { log: base.log, within: base, session: true };
  for (const w of base.log) w.before = true;
  base.recording = scope;
  return scope;
}

/** Close `scope`, handing its writes to the one it was opened in: as part of `entry`, the one a commit recorded there,
 *  or as writes no entry holds. What a journal opened on the base history wrote since the open session began goes to that
 *  session instead. The outermost scope drops the log. */
export function closeScope(scope: WriteScope, entry?: Entry): void {
  const { log, within, session } = scope;
  if (!within) {
    log.length = 0;
    return;
  }
  keepWrites(log, (w) => !w.cleared || w.scope !== scope);
  if (session) {
    delete within.recording;
    for (const w of log) delete w.before;
  }
  for (const w of log) {
    if (w.scope !== scope) continue;
    w.scope = w.before ? within : within.recording ?? within;
    if (session) continue;
    const label = labelOf(w);
    delete w.of;
    delete w.label;
    if (entry) w.entry = entry;
    else {
      delete w.entry;
      if (label !== undefined) w.label = label;
      w.spent = true;
    }
  }
  log.splice(0, settledBefore(log, (w) => w.scope.within === undefined));
}

function keepWrites(log: Write[], keep: (w: Write) => boolean): void {
  let n = 0;
  for (const w of log) if (keep(w)) log[n++] = w;
  log.length = n;
}

/** Whether `scope`'s entries are the base history's: its own scope, or that of a session on it. */
export const isBase = (scope: WriteScope): boolean => scope.within === undefined || scope.session;

/** Leave the base history's own writes in `log` out of every save from now: a clear or restore has taken their entries. */
export function clearOwn(log: Write[]): void {
  keepWrites(log, (w) => w.scope.within !== undefined);
  for (const w of log) if (w.scope.session) w.cleared = true;
}

/** The entry `w` is part of, or steps. */
export const namedBy = (w: Write): Entry | undefined => w.entry ?? w.of;

/** The entry `w` leaves applied; undefined for one that takes its entry back, or names none. */
export const appliedAs = (w: Write): Entry | undefined => w.entry ?? (w.back ? undefined : w.of);

/** Whether `w` is what a push or a step that threw left, no entry holding it. */
export const isLeftover = (w: Write): boolean => !namedBy(w) && !w.spent;

export const labelOf = (w: Write): string | undefined => namedBy(w)?.label ?? w.label;

/** How many of `log`'s first writes the entries they name account for whole, `own` telling the history's writes from an
 *  open scope's: those before the first that is an open scope's or names no entry, and before every part of an entry
 *  with a later part past it. All of them, when no open scope wrote any. */
export function settledBefore(log: readonly Write[], own: (w: Write) => boolean): number {
  if (log.every(own)) return log.length;
  let cut = log.findIndex((w) => !own(w) || !namedBy(w));
  const last = new Map<Entry, number>();
  log.forEach((w, i) => { if (w.entry) last.set(w.entry, i); });
  for (let i = cut - 1; i >= 0; i--) {
    const { entry } = log[i]!;
    if (entry && last.get(entry)! >= cut) cut = i;
  }
  return cut;
}

/** Add `write`, unless it is the base history's own with nothing of a journal's or a session's before it: no cancel,
 *  discard, or save reads that one. */
function addWrite(write: Write): Write | undefined {
  const { log, within } = write.scope;
  if (!within && log.length === 0) return undefined;
  log.push(write);
  return write;
}

export function isInside(scope: WriteScope, outer: WriteScope): boolean {
  for (let at: WriteScope | undefined = scope; at; at = at.within) if (at === outer) return true;
  return false;
}

/** Whether taking back `scope` takes back `w`: for a session, every write since it began, one made through a journal
 *  opened earlier included; for any other, those made in it or inside it. */
const takesBack = (scope: WriteScope, w: Write): boolean => (scope.session ? !w.before : isInside(w.scope, scope));

/** Whether anything a take-back of `scope` would take back is still logged. */
export function wroteIn(scope: WriteScope): boolean {
  return scope.log.some((w) => takesBack(scope, w));
}

/** Log `ops`, which have just run and all changed something; `entry` when a push or a coalesce made it. Answers the
 *  record, so a caller that learns its entry only later can name it with `nameEntry`. */
export function logBatch(scope: WriteScope, ops: readonly Op[], entry?: Entry): object | undefined {
  if (ops.length === 0) return undefined;
  return addWrite({ scope, runs: [plainRun(ops)], back: false, ...(entry ? { entry } : {}) });
}

/** Name `entry` as the one the write `logBatch` answered was recorded in. */
export function nameEntry(write: object | undefined, entry: Entry | undefined): void {
  if (write && entry) (write as Write).entry = entry;
}

/** The ops `runs` stepped `back` or forward apply, in the order they apply. */
export function steppedOps(runs: readonly Run[], back: boolean): Op[] {
  return back ? [...runs].reverse().flatMap((run) => inverses(run.baseOps)) : runs.flatMap((run) => [...run.forwardOps]);
}

/** What everything still logged in `scope` or inside it applied, in the order it ran: applied to a copy of the state the
 *  scope opened on, it makes what the scope changed. */
export function appliedIn(scope: WriteScope): Op[] {
  return scope.log.flatMap((w) => (isInside(w.scope, scope) ? steppedOps(w.runs, w.back) : []));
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
  if (entry && back && last?.scope === scope && !last.before && !last.back && namedBy(last) === entry && sameRuns(last.runs, runs)) {
    log.pop();
    return;
  }
  addWrite({ scope, runs, back, ...(entry ? { of: entry } : {}) });
}

/** Log a batch of `ops`, `moved` of which changed something, that has just coalesced into `entry`: as part of its last
 *  write when nothing was written since, so a long run stays one record. */
export function logCoalesce(scope: WriteScope, entry: Entry, ops: readonly Op[], moved: readonly Op[]): void {
  const last = scope.log[scope.log.length - 1];
  const run = last?.entry === entry && !last.before ? last.runs[0] : undefined;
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

/** Take back, newest first, every write of `scope`'s (`takesBack`), then run `after`, and answer what moved. When
 *  either throws, what the take-back did is made again, exactly in reverse (`remake`), and the throw propagates, with
 *  the log as it was. */
export function takeBack(scope: WriteScope, applier: Applier, after: () => void, logger: HistoryLogger): TakenBack {
  const { log } = scope;
  const taken: {
    at: number; runs: readonly Run[]; back: boolean; scope: WriteScope; entry: Entry | undefined; stepped: readonly SteppedRun[];
  }[] = [];
  try {
    for (let at = log.length - 1; at >= 0; at--) {
      const { scope: made, runs, back, cleared } = log[at]!;
      if (!takesBack(scope, log[at]!)) continue;
      const stepped = applier.steppedRuns(runs, !back, { applied: [], recovered: true });
      taken.push({ at, runs: stepped.map((s) => s.moved), back: !back, scope: made, entry: cleared ? undefined : namedBy(log[at]!), stepped });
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
  for (const { at, runs, back, scope: made, entry } of taken) {
    last &&= at === log.length - 1 && !log[at]!.before;
    if (last) log.pop();
    else logStep(made, runs, back, entry);
  }
  return taken;
}
