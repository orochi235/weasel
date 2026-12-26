/**
 * How a scene mutation becomes an undo entry: recorded on its own, collected
 * into the batch it runs in, or left to the engine or the untracked run that
 * is driving it.
 */
import { appendAll } from '@weasel-js/registry';
import type { History, Journal, RecordEntryOptions } from '@weasel-js/history';
import type { ArrangedPose } from 'core/ops/arrange';
import type { Op } from 'core/ops/types';
import type { AppliedLog } from './appliedLog';
import type { ArrivalMark, ArrivalWindow } from './arrivalWindow';
import { bindOpToAdapter, unwind } from './boundOps';
import type { EditMode } from './editMode';
import type { EditPasses } from './editPass';
import type { OpMemory } from './opMemory';
import type { Notifier } from './notifier';
import type { NodeId } from './types';

/** What the recorder needs from the scene it records for. */
export interface RecorderEnv {
  notifier: Notifier;
  /** The notifier's version less the selection's own changes, as `getContentVersion` answers it. */
  contentVersion(): number;
  mode: EditMode;
  /** The scene's own undo/redo engine. */
  engine: History;
  /** The journal edits go to now, ahead of `engine`, or null. */
  journal(): Journal | null;
  /** Apply a registered op's forward half, and answer what `ranOp` makes it from. */
  runOp(kind: string, payload: unknown): OpMemory;
  /** A registered op as the engine holds it: one to run, or one `runOp` has. */
  makeOp(kind: string, payload: unknown): Op;
  ranOp(ran: OpMemory): Op;
  /** An op ran that no entry will hold. */
  unrecorded(kind: string, payload: unknown): void;
  log: AppliedLog;
  arrivals: Pick<ArrivalWindow<unknown>, 'bareLayoutEdit' | 'open' | 'settle' | 'emitReflow' | 'abandon' | 'nest' | 'settleNested' | 'unnest'>;
  passes: Pick<EditPasses, 'any' | 'open' | 'note' | 'run' | 'abandon'>;
  selection(): readonly NodeId[];
  /** Write one pose an arrival settle decided. */
  writePose(id: string, pose: unknown): void;
  /** Run `fn` as an edit made by a scene call labeled `label`. */
  labeled<T>(label: string, via: 'call', fn: () => T): T;
  /** `labeled`'s two halves, for the bare call's path. */
  label(label: string, via: 'call'): boolean;
  unlabel(): void;
}

/** Options for `scene.batch`. */
export interface SceneBatchOptions {
  /** Fold this batch's entry into the one before it when that one carries the same key and
   *  nothing came between: one undo entry for a run of batches, such as a color dragged. */
  coalesceKey?: string;
}

export interface Recorder {
  /** Apply a registered op as part of whatever edit is running. */
  record(kind: string, payload: unknown, label: string): void;
  /** Run the recording half of a mutation. One that touches a laid-out
   *  container, called bare, runs as a batch of its own: that is what puts
   *  the arrangement it triggers in the same undo step. */
  edit<T>(label: string, touchesLayout: boolean, fn: () => T): T;
  batch<T>(label: string, fn: () => T, options?: SceneBatchOptions): T;
  untracked<T>(fn: () => T): T;
  /** Whether an edit made now would join an open `batch`'s entry. */
  joins(): boolean;
  /** Whether an outermost `batch` is open and collecting its entry, whatever drives the edit made now. */
  collecting(): boolean;
  /** Apply ops built outside the scene as part of the open `batch`, all or
   *  none. Its entry holds the kit ops they cause, and beside them, bound to
   *  `adapter`, any op that wrote no scene state. */
  join(ops: Op[], adapter: unknown): void;
  /** Put ops that have already applied in the open `batch`'s entry, where
   *  a throw takes them back with the rest. Answers false, taking none, with no
   *  batch collecting. */
  joinApplied(ops: readonly Op[]): boolean;
  /** Apply an edit pass's ops as part of the edit running now: joined to the
   *  open `batch`'s entry, or beside the kit ops an engine step records, so
   *  undo takes back one that wrote no scene state. Answers how many changed
   *  something, and those applied outside a batch that wrote no scene state,
   *  for the caller to take back if the edit fails. */
  applyPassOps(ops: readonly Op[], adapter: unknown): { applied: number; outer: Op[] };
  /** Mark how much the open `batch` has collected, ops and outside writes alike; the answer takes back the
   *  outside writes collected since, newest first, and drops what was collected since. Every `atomically` takes
   *  one, so a throw it catches leaves the batch as it was when it opened. */
  savepoint(): () => void;
  /** Run `step`, and answer with the kit ops applied during it. */
  capturing<T>(step: () => T): { result: T; ops: Op[] };
  /** Run `fn` as a history engine's step: the ops it applies may re-enter
   *  scene mutation methods, which apply but do not record. The caller
   *  notifies once after. */
  engineDriven<T>(fn: () => T): T;
}

/** Hand a bare call's op to the open journal, else the engine, which applies it itself: that is
 *  what lets it coalesce. Every bare scene call runs this, so it opens its label and mode without
 *  closures. */
function pushOwn(env: RecorderEnv, op: Op, label: string): void {
  const labeled = env.label(label, 'call');
  env.mode.enter('own');
  try {
    const journal = env.journal();
    if (journal) journal.applyOps([op], label);
    else env.engine.apply(op, label);
  } finally {
    env.mode.leave('own');
    if (labeled) env.unlabel();
  }
}

/** End the coalescing run on the engine and on the open journal alike. */
function sealAll(env: RecorderEnv): void {
  env.engine.seal();
  env.journal()?.seal();
}

/** What an entry records for `op`: the ops it names as caused, as a push records them, else itself. */
function asRecorded(op: Op): Op[] {
  return op.caused?.() ?? [op];
}

/** The outermost open batch's entry, as it collects. */
interface Collecting {
  label: string;
  ops: Op[];
  /** The ops it holds that wrote outside the scene, which a refusal unwinds. */
  outer: Op[];
  entry: RecordEntryOptions;
  /** The journal edits went to when it opened, or null for the engine: where its entry lands, whatever the accessor
   *  answers by the time it closes. */
  journal: Journal | null;
}

/** `Recorder.join` into `into`, all or none: answers how many of `ops`
 *  changed something. An op that wrote outside the scene goes straight into
 *  `into.outer`, where a throw's savepoint finds it to take back. */
function joinBatch(env: RecorderEnv, into: Collecting, ops: readonly Op[], adapter: unknown): number {
  let applied = 0;
  env.log.atomically(() => {
    for (const op of ops) {
      const before = into.ops.length;
      const result = op.apply(adapter);
      if (result === false || result === 'noop') continue;
      applied++;
      if (into.ops.length > before) continue;
      const bound = bindOpToAdapter(op, adapter);
      into.outer.push(bound);
      appendAll(into.ops, asRecorded(bound));
    }
  }, () => false);
  return applied;
}

/** Apply `ops` outside a batch, beside the kit ops an engine step is
 *  `captured`: one that wrote no scene state is captured itself, bound to
 *  `adapter`, so its entry undoes it. `captured` is null where nothing records. */
function applyCapturing(ops: readonly Op[], adapter: unknown, captured: Op[] | null): { applied: number; outer: Op[] } {
  let applied = 0;
  const outer: Op[] = [];
  try {
    for (const op of ops) {
      const before = captured?.length ?? 0;
      const result = op.apply(adapter);
      if (result === false || result === 'noop') continue;
      applied++;
      if (captured === null || captured.length > before) continue;
      outer.push(bindOpToAdapter(op, adapter));
      captured.push(...asRecorded(outer[outer.length - 1]!));
    }
  } catch (err) {
    unwind(outer);
    throw err;
  }
  return { applied, outer };
}

const NOTHING_TO_RESTORE = (): void => {};

/** `Recorder.savepoint` over the open batch `into`, if any. */
function batchSavepoint(into: Collecting | null): () => void {
  if (into === null) return NOTHING_TO_RESTORE;
  const ops = into.ops.length;
  const outer = into.outer.length;
  return () => {
    unwind(into.outer.slice(outer));
    into.outer.length = outer;
    into.ops.length = ops;
  };
}

/** Write the poses a settle decided, keeping each in `settled`. */
function writeSettled(env: Pick<RecorderEnv, 'writePose'>, poses: readonly ArrangedPose[], settled: ArrangedPose[]): void {
  for (const p of poses) {
    settled.push(p);
    env.writePose(p.id, p.to);
  }
}

/** `Recorder.untracked`. Its arrivals settle in a window of its own, nested over an enclosing edit's, so what it
 *  arranges is settled here, unrecorded, and a throw leaves the enclosing window as it was. `hold` takes what it
 *  settled, to report once an enclosing batch lands, and answers false to have it reported now. */
function runUntracked<T>(env: RecorderEnv, fn: () => T, hold: (moves: ArrangedPose[]) => boolean): T {
  const { notifier, mode, log, arrivals } = env;
  const versionBefore = notifier.version();
  const enclosing = arrivals.nest();
  const ownsArrivals = enclosing !== null || arrivals.open(true);
  const settled = ownsArrivals ? [] as ArrangedPose[] : null;
  let carry: ArrivalMark | null = null;
  let landed = false;
  return notifier.deferred(() => mode.during('untracked', () => {
    const result = log.atomically(() => {
      const out = fn();
      if (enclosing !== null) {
        const nested = arrivals.settleNested(enclosing);
        writeSettled(env, nested.poses, settled!);
        carry = nested.carry;
      } else if (settled !== null) {
        writeSettled(env, arrivals.settle(), settled);
      }
      return out;
    }, () => false);
    landed = true;
    return result;
  }), () => {
    if (enclosing !== null) arrivals.unnest(enclosing, carry ?? undefined);
    else if (ownsArrivals) arrivals.abandon();
    if (notifier.version() !== versionBefore) sealAll(env);
    if (landed && settled !== null && !hold(settled)) arrivals.emitReflow(settled);
  });
}

/** Where the outermost open batch collects, shared by the recorder and `runBatch`. */
interface BatchSlot {
  /** The outermost open batch, while it is recording. */
  collecting: Collecting | null;
  /** What each untracked run inside it settled, reported once it lands. */
  held: ArrangedPose[][];
}

/** `fn`, then the poses its arrivals settle to, kept in `settled`, and its passes' ops, for whichever this edit
 *  owns. */
function withArrivalsSettled<T>(env: RecorderEnv, fn: () => T, settled: ArrangedPose[] | null, ownsPasses: boolean): T {
  const result = fn();
  if (settled !== null) writeSettled(env, env.arrivals.settle(), settled);
  if (ownsPasses) env.passes.run();
  return result;
}

/** `scene.batch`, collecting into `slot`; `asPushed` lands its entry under the rule a bare edit's push follows, for
 *  the batch `record` opens around a bare edit while passes listen. */
function runBatch<T>(
  env: RecorderEnv, slot: BatchSlot, label: string, fn: () => T, options: SceneBatchOptions = {}, asPushed = false,
): T {
  const { notifier, mode, engine, log, arrivals, passes } = env;
  const outermost = !mode.open();
  // Captured at open, not at recordEntry: by the time the batch closes
  // the selection has already moved to wherever the batch put it.
  if (outermost) {
    const entry: RecordEntryOptions = { selectionBefore: env.selection(), ...options, ...(asPushed ? { coalesceByOpKeys: true } : {}) };
    slot.collecting = { label, ops: [], outer: [], entry, journal: env.journal() };
  }
  const ownsArrivals = outermost && arrivals.open(true);
  const settled = ownsArrivals ? [] as ArrangedPose[] : null;
  const ownsPasses = outermost && passes.open();
  let landed = false;
  const contentAtOpen = env.contentVersion();
  return env.labeled(label, 'call', () => notifier.deferred(() => mode.during('batch', () => {
    // A batch inside another joins its entry, and a throw out of it takes back only its own writes: the caller may
    // catch it and go on.
    if (!outermost) return log.atomically(fn, () => false);
    try {
      const result = log.atomically(
        () => withArrivalsSettled(env, fn, settled, ownsPasses),
        () => (slot.collecting?.ops.length ?? 0) > 0,
      );
      landed = true;
      // An entry of joined adapter ops alone wrote no content that notified, but `canUndo` answers differently once
      // it lands. A selection notice is not content, and this one goes out inside the same hold, so subscribers
      // hear once.
      if ((slot.collecting?.ops.length ?? 0) > 0 && env.contentVersion() === contentAtOpen) notifier.notify();
      return result;
    } catch (err) {
      // Reverted already, outside writes included, by the savepoint `atomically` took; the half-built entry must
      // not reach history.
      slot.collecting = null;
      throw err;
    }
  }), () => {
    if (ownsArrivals) arrivals.abandon();
    if (ownsPasses) passes.abandon();
    if (!outermost) return;
    const reports = slot.held;
    slot.held = [];
    if (!landed || !slot.collecting) return;
    const finished = slot.collecting;
    slot.collecting = null;
    // The ops were applied as they were issued, so the entry is pushed
    // without re-applying.
    if (finished.ops.length > 0) {
      // A journal closed beneath the batch takes nothing more; its edits then land where edits go now.
      const at = finished.journal?.isActive() ? finished.journal : env.journal();
      (at ?? engine).recordEntry(finished.ops, finished.label, finished.entry);
    }
    // Once the edit has landed and its mode has closed, and before the scene's subscribers hear of it: a reflow
    // listener reads the entry, and an edit it makes is one of its own. One report per settle, oldest first.
    if (settled !== null) reports.push(settled);
    for (const moves of reports) arrivals.emitReflow(moves);
  }));
}

export function createRecorder(env: RecorderEnv): Recorder {
  const { notifier, mode, log, arrivals, passes } = env;
  const slot: BatchSlot = { collecting: null, held: [] };
  /** The kit ops applied since the innermost `capturing` opened. */
  let captured: Op[] | null = null;
  /** How deep the handlers of recorded registered ops are running now. */
  let runningOp = 0;
  const batch = <T>(label: string, fn: () => T, options?: SceneBatchOptions, asPushed?: boolean): T =>
    runBatch(env, slot, label, fn, options, asPushed);

  /** Run a recorded registered op's handler: the scene writes it makes are its own, which its entry already holds. */
  function asOwnOp<T>(fn: () => T): T {
    runningOp++;
    try {
      return fn();
    } finally {
      runningOp--;
    }
  }

  function record(kind: string, payload: unknown, label: string): void {
    // A write a recorded registered op's handler makes: its op holds it, and its revert undoes it, so it applies and
    // is logged, for a throw to take back, but goes in no entry.
    if (runningOp > 0 && !mode.untracked()) {
      passes.note(kind, payload);
      env.labeled(label, 'call', () => log.logApplied(env.runOp(kind, payload), false));
      return void notifier.notify();
    }
    // While passes listen, a bare edit is a batch of its own, so their ops land in its entry.
    // Its entry coalesces as the bare edit's push would have, by its ops' keys inside the window.
    if (mode.records() && !slot.collecting && passes.any()) return void batch(label, () => record(kind, payload, label), {}, true);
    passes.note(kind, payload);
    if (mode.records() && !slot.collecting) {
      // A kit op's handler writes the scene directly; any other kind's may call back into it, and a throw partway
      // takes back what it wrote.
      if (kind.startsWith('kit:')) pushOwn(env, env.makeOp(kind, payload), label);
      else log.atomically(() => asOwnOp(() => pushOwn(env, env.makeOp(kind, payload), label)), () => true);
    } else {
      env.labeled(label, 'call', () => {
        const into = mode.records() ? slot.collecting!.ops : mode.untracked() ? null : captured;
        // As on the bare path, a throw partway through a handler takes back what it wrote; once it ran, its writes
        // join the enclosing edit's log.
        const ran = into && !kind.startsWith('kit:')
          ? log.atomically(() => asOwnOp(() => env.runOp(kind, payload)), () => false)
          : env.runOp(kind, payload);
        log.logApplied(ran, false);
        if (into) into.push(env.ranOp(ran));
        else env.unrecorded(kind, payload);
      });
    }
    notifier.notify();
  }

  return {
    record,
    edit: (label, touchesLayout, fn) => (touchesLayout && arrivals.bareLayoutEdit() ? batch(label, fn) : fn()),
    batch: (label, fn, options) => batch(label, fn, options),
    untracked: (fn) => runUntracked(env, fn, (moves) => {
      if (slot.collecting === null) return false;
      slot.held.push(moves);
      return true;
    }),
    joins: () => mode.records() && slot.collecting !== null,
    collecting: () => slot.collecting !== null,
    join: (ops, adapter) => void joinBatch(env, slot.collecting!, ops, adapter),
    joinApplied(ops) {
      if (slot.collecting === null) return false;
      appendAll(slot.collecting.outer, ops);
      for (const op of ops) appendAll(slot.collecting.ops, asRecorded(op));
      return true;
    },
    applyPassOps(ops, adapter) {
      if (mode.records() && slot.collecting !== null) return { applied: joinBatch(env, slot.collecting, ops, adapter), outer: [] };
      return applyCapturing(ops, adapter, mode.untracked() ? null : captured);
    },
    savepoint: () => batchSavepoint(slot.collecting),
    capturing(step) {
      const enclosing = captured;
      const ops: Op[] = [];
      captured = ops;
      try {
        return { result: step(), ops };
      } finally {
        captured = enclosing;
      }
    },
    engineDriven: (fn) => mode.during('engine', () => notifier.muted(fn)),
  };
}
