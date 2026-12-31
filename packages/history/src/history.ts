import type { Op } from './op';
import { appliedHalves, stepOf } from './entryOps';
import { createApplier, type Applier } from './replay';
import type { Halves } from './runs';
import { createStackView } from './stackView';
import { createWalk } from './walk';
import { createVersionClock } from './versionClock';
import { createForks, refill } from './forks';
import { createRecorder } from './recording';
import { inWriteOrder } from './writeOrder';
import { projectCommits } from './projectCommits';
import { interleavedSave } from './saveOrder';
import { _journalHistoryInternal, type Journal, type JournalOptions } from './journal';
import { createBatch } from './batch';
import { createJournalSlot } from './journalSlot';
import { clearOwn, closeScope, openScope, takeBack, wroteIn, type TakenBack, type WriteScope } from './writeLog';
import { openSession, selectOrPutBack, type OpenSession } from './session';
import { snapshot, type Entry, type HistoryLogger, type SerializedHistory } from './serialized';
import { HistoryRestoreError, rebuilt, type HistoryRestoreReport, type RebuildOp, type RestoreOptions } from './restore';
import { snapshotFault } from './snapshotShape';
import type { CreateHistoryOptions, History, HistorySelection, HistoryStep, RecordEntryOptions } from './historyTypes';

export { touchedIdsOf, withoutSerializedOps } from './serialized';
export type { HistoryLogger, SerializedHistory, SerializedHistoryEntry, SerializedOp, SerializedRun, SerializeOptions } from './serialized';
export { HistoryRestoreError } from './restore';
export type {
  HistoryRecovery, HistoryRestoreReport, RebuildContext, RebuildOp, RestoreOptions, UnresolvableOp, UnresolvedOp,
} from './restore';
export type {
  EvictedEntry, HistoryBatchOptions, HistoryEntry, HistoryBranch, History, HistorySelection, HistorySession, HistoryStep, RecordEntryOptions,
  CreateHistoryOptions,
} from './historyTypes';

/** What a journal needs from a history beyond its public surface: both halves
 *  of what it holds applied, and a way to record both on its parent. */
interface JournalAccess {
  /** Where this history logs what it writes now: a journal's always, a base history's while a session is open. */
  readonly writes: WriteScope | undefined;
  /** Both halves of every applied entry and of what the commit of each journal still open here would record. */
  pendingOps(): ReturnType<typeof appliedHalves>;
  /** Reads the history's clock. */
  now(): number;
  /** `at` is the time the entry is stamped with, `applied` what changed something, when not every forward op did.
   *  `recorded` hears the entry that holds the ops, before any listener does. */
  record(
    halves: Halves, label: string, at: number, options?: RecordEntryOptions, applied?: readonly Op[],
    recorded?: (entry: Entry) => void,
  ): void;
  /** Take back every write logged here or in a journal opened inside, all or none, then select `ids` if any write was
   *  taken back. The stacks stay as they are. */
  takeBack(ids: readonly string[] | undefined): TakenBack;
  /** Let go of the entries and the log without applying anything, and answer what tells the listeners: a bump per step
   *  handed to it, or one plain bump when handed none. */
  end(): (steps: readonly HistoryStep[]) => void;
  /** Let go of the entries, branches and coalescing run without applying or telling anything, as a commit does once
   *  its parent's entry is captured. */
  release(): void;
}

const JOURNAL_ACCESS = new WeakMap<History, JournalAccess>();

const HELD_ENTRIES = new WeakMap<History, {
  entries(): Iterable<Entry>;
  unclosed(): ReadonlySet<Journal>;
}>();

/** Every op `history` holds, both halves of each undo, redo, and kept-branch entry, so one in both comes twice. Unlike
 *  `serialize`, it leaves out none that could not be saved. For `@weasel-js/core`. */
export function* _heldOpsInternal(history: History, includeJournals = false): Generator<Op, void, undefined> {
  const held = HELD_ENTRIES.get(history);
  if (!held) throw new Error('Not a history built by createHistory');
  for (const e of held.entries()) {
    yield* e.forwardOps;
    if (e.baseOps !== e.forwardOps) yield* e.baseOps;
  }
  if (includeJournals) for (const journal of held.unclosed()) {
    const inner = _journalHistoryInternal(journal);
    if (inner !== undefined) yield* _heldOpsInternal(inner, true);
  }
}

/** Called by `Journal.commit`. Not part of the public API. */
export function _journalAccessInternal(history: History): JournalAccess {
  const access = JOURNAL_ACCESS.get(history);
  if (!access) throw new Error('Not a history built by createHistory');
  return access;
}

/** Silent default — keeps every call site unconditional. */
const SILENT: HistoryLogger = { log: () => {}, warn: () => {} };

/** `n`, once it is a depth `goto` can walk to on a history of `total` entries. */
function gotoDepth(n: number, total: number): number {
  if (Number.isInteger(n) && n >= 0 && n <= total) return n;
  throw new RangeError(`goto: depth ${n} is not a whole number from 0 to ${total}`);
}

/** The undo-stack cap `historyLimit` asks for: unbounded when omitted, a negative one clamped to 0. */
function limitOf(limit: number | undefined): number {
  if (Number.isNaN(limit)) throw new RangeError('createHistory: historyLimit is NaN');
  // A fractional cap keeps the whole entries under it, as the undo stack's `length > limit` already does.
  return Math.max(0, Math.floor(limit ?? Infinity));
}

function retentionActions(
  forks: ReturnType<typeof createForks>, redoStack: Entry[], clock: ReturnType<typeof createVersionClock>,
  hostDrop: <T>(drop: () => T) => T, refuseInBatch: () => void,
): Pick<History, 'prune' | 'branches' | 'dropRedo' | 'dropBranch' | 'switchBranch'> {
  return {
    // `onEvict` hears of an eviction once the step that made it is published: after the step's listeners, in turn with
    // any step queued ahead of it.
    prune(t) {
      refuseInBatch();
      const evicted = forks.evictBefore(t);
      const notify = forks.takeEvictions();
      if (evicted.length > 0) clock.bump(stepOf('prune', evicted), false, notify);
      else clock.later(notify);
    },
    branches: forks.branches,
    dropRedo() {
      refuseInBatch();
      if (redoStack.length === 0) return;
      const dropped = hostDrop(() => {
        const retired = forks.retireRedo(forks.forkPoint());
        forks.evictPast(Infinity);
        return retired;
      });
      clock.bump(stepOf('drop', dropped), false, forks.takeEvictions());
    },
    dropBranch(id) {
      refuseInBatch();
      const dropped = hostDrop(() => forks.discard(id));
      const notify = forks.takeEvictions();
      if (dropped) clock.bump(stepOf('drop', dropped), false, notify);
      else clock.later(notify);
    },
    switchBranch(id) {
      refuseInBatch();
      const chosen = forks.switchTo(id);
      const notify = forks.takeEvictions();
      if (chosen) clock.bump(stepOf('branch', chosen), false, notify);
      else clock.later(notify);
    },
  };
}

/** Build an op-batched undo/redo `History`. The adapter is passed to each op's `apply`/`invert`. */
export function createHistory(adapter: unknown, options: CreateHistoryOptions = {}): History {
  return _createHistoryInternal(adapter, options, undefined);
}

/** What a journal does to the history holding its entries as it closes. */
function closing(
  { undoStack, redoStack, forks, clock, selection, logger, writes, applier }: {
    undoStack: Entry[]; redoStack: Entry[]; forks: ReturnType<typeof createForks>; clock: ReturnType<typeof createVersionClock>;
    selection: HistorySelection | undefined; logger: HistoryLogger; writes: WriteScope | undefined; applier: Applier;
  },
): Pick<JournalAccess, 'takeBack' | 'end' | 'release'> {
  return {
    release() {
      undoStack.length = 0;
      redoStack.length = 0;
      forks.reset();
      clock.seal();
    },
    takeBack(ids) {
      if (!writes) return [];
      // With nothing to take back, the selection is left as the user has it.
      const chosen = wroteIn(writes) ? ids : undefined;
      return takeBack(writes, applier, () => selectOrPutBack(selection, chosen, logger), logger);
    },
    end() {
      undoStack.length = 0;
      redoStack.length = 0;
      forks.reset();
      if (writes) closeScope(writes);
      return (steps) => {
        if (steps.length === 0) clock.bump();
        for (const step of steps) clock.bump(step);
      };
    },
  };
}

/** `createHistory`, for a journal's entries when `writes` is where it logs what they write. Not part of the public API. */
export function _createHistoryInternal(adapter: unknown, options: CreateHistoryOptions, writes: WriteScope | undefined): History {
  const undoStack: Entry[] = [];
  const redoStack: Entry[] = [];
  const coalesceWindowMs = options.coalesceWindowMs ?? 0;
  const now = options.now ?? (() => Date.now());
  const historyLimit = limitOf(options.historyLimit);
  const customRebuild = options.rebuildOp;
  // Read once, as the rest are, so a caller may change the options object for its next history.
  const branching = options.branching ?? false;
  const onEvict = options.onEvict;
  const selection = options.selection;
  const logger = options.debug ?? SILENT;
  const clock = createVersionClock();
  /** The session open on this base history, if any. */
  let session: OpenSession | undefined;
  /** A base history's log of every write, kept from the first journal or session opened until none is open: where a
   *  write of its own falls among a journal's, which a save follows. */
  let base: WriteScope | undefined;
  const holdBase = (): WriteScope => (base ??= openScope(undefined));
  const releaseBase = (): void => {
    if (!base || session || journals.unclosed().size > 0) return;
    closeScope(base);
    base = undefined;
  };
  const journals = createJournalSlot(adapter, {
    coalesceWindowMs, now, debug: logger,
    ...(selection ? { selection } : {}),
  }, clock.seal, releaseBase);
  /** Where the history logs what it writes now. */
  const currentWrites = (): WriteScope | undefined => writes ?? session?.scope ?? base;

  const forks = createForks({ undoStack, redoStack, branching, branchLimit: historyLimit, onEvict, logger });

  const applier = createApplier(adapter, logger, currentWrites);
  const { applyBatch, stepRuns } = applier;

  const { walkTo, walkOrReturn, reported, readSelection } = createWalk({
    undoStack, redoStack, selection, stepRuns, logger, writes: currentWrites, report: clock.bump, later: clock.later,
  });

  const recorder = createRecorder({
    undoStack, forks, clock, applyBatch, readSelection, now, coalesceWindowMs, historyLimit, logger, writes: currentWrites,
  });
  const { pushOrCoalesce, record, recordRan } = recorder;

  const beginJournal = (opts: JournalOptions): Journal => {
    if (!writes) holdBase();
    try {
      return journals.begin(history, opts);
    } catch (err) {
      releaseBase();
      throw err;
    }
  };

  const heldEntries = (): Entry[] => [...undoStack, ...redoStack, ...[...forks.state().forks.values()].flat(2)];

  const history: History = {
    ...createStackView(undoStack, redoStack),
    deferBranchLimit: () => {
      const release = forks.deferBranchLimit();
      return () => {
        const dropped = release();
        const notify = forks.takeEvictions();
        if (dropped.length > 0) clock.bump(stepOf('drop', dropped), false, notify);
        else clock.later(notify);
      };
    },
    apply(op, label) {
      const batch = journals.batch();
      if (batch) return batch.apply(op, label);
      journals.refuse();
      pushOrCoalesce([op], label ?? op.label ?? '', true);
    },
    applyOps(ops, label) {
      const batch = journals.batch();
      if (batch) return batch.applyOps(ops, label);
      journals.refuse();
      pushOrCoalesce(ops, label);
    },
    undo() {
      journals.refuse();
      if (undoStack.length > 0) reported('undo', (into) => walkTo(undoStack.length - 1, into));
    },
    redo() {
      journals.refuse();
      if (redoStack.length > 0) reported('redo', (into) => walkTo(undoStack.length + 1, into));
    },
    seal() {
      clock.seal();
    },
    clear: () => {
      journals.refuseInBatch();
      const had = undoStack.length > 0 || redoStack.length > 0;
      undoStack.length = 0;
      redoStack.length = 0;
      const changed = forks.reset() || had;
      if (base) clearOwn(base.log);
      session?.replaced();
      if (changed) clock.bump(stepOf('clear'));
    },
    goto(n) {
      // Total length stays constant during this walk: entries only move between the two stacks.
      const depth = gotoDepth(n, undoStack.length + redoStack.length);
      journals.refuse();
      if (depth === undoStack.length) return;
      reported('goto', (into) => walkOrReturn(n, into));
    },
    ...retentionActions(forks, redoStack, clock, (drop) => (session ? session.dropping(drop) : drop()), journals.refuseInBatch),
    heldEntryIds: () => new Set(heldEntries().map((e) => e.id)),
    getVersion: clock.current,
    subscribe: clock.subscribe,
    observe: clock.observe,
    // A journal still open has written to the adapter, so the document saved beside this holds its edits: they are
    // saved as the entries its commit would record, and the state before them stays one undo away. Where another write
    // came between or after theirs, the save follows the order the writes were made instead, so every undo of it lands
    // on a state the document was in; the live commit still records one entry on top.
    serialize(serializeOptions) {
      const stacks = { undoStack, redoStack, ...forks.state(), nextEntryId: recorder.nextEntryId() };
      const pending = journals.pending();
      const project = { now, branching, limit: historyLimit, anchored: clock.anchored() };
      const ordered = base && pending.length > 0 ? interleavedSave(base.log, stacks, pending) : undefined;
      return snapshot(ordered
        ? projectCommits(ordered.stacks, ordered.steps, { ...project, anchored: false })
        : projectCommits(stacks, pending.map((commit) => ({ commit })), project), logger, serializeOptions);
    },
    recordEntry(ops: Op[], label: string, options?: RecordEntryOptions): void {
      const batch = journals.batch();
      if (batch) return batch.recordEntry(ops, label);
      journals.refuse();
      recordRan(ops, label, options);
    },
    nextEntryId: recorder.nextEntryId,
    beginJournal,
    batch: createBatch({
      journals, logger,
      // Its entries never merge by op key, so each keeps the state it found.
      begin: (label, { coalesceKey }) => beginJournal({
        label, coalesceWindowMs: 0, batch: coalesceKey === undefined ? {} : { coalesceKey },
      }),
    }),
    beginSession() {
      if (writes) throw new Error('beginSession: a journal\'s history takes no session');
      journals.refuse();
      if (session) throw new Error('beginSession: a session is already open on this history');
      session = openSession({
        undoStack, redoStack, forks, clock, applier, selection, logger, now, historyLimit, branching, within: holdBase(),
        takeId: recorder.takeId, held: heldEntries, reportsEvictions: onEvict !== undefined, refuseJournal: journals.refuse, unclosedJournals: journals.unclosed,
        closed: () => { session = undefined; releaseBase(); },
      });
      return session.handle;
    },
    activeJournal: journals.active,
    observeJournal: journals.observeJournal,
    resumeJournal: (journal) => journals.resume(history, journal),
    restore(serialized: SerializedHistory, restoreOptions: RestoreOptions = {}): HistoryRestoreReport {
      journals.refuseInBatch();
      // A suspended journal's edits are already in a snapshot saved while it was open; kept open over the restored
      // stacks, its commit or the next save would record them twice.
      if (journals.unclosed().size > 0) throw new Error('History.restore: a journal opened on this history is still open — commit or cancel it first');
      const fault = snapshotFault(serialized);
      if (fault) {
        const report = { restored: false, unresolved: [] };
        const message = `History.restore: malformed snapshot: ${fault}`;
        if ((restoreOptions.recovery ?? 'strict') === 'strict') throw new HistoryRestoreError(report, message);
        logger.warn(`${message} — dropped`);
        return report;
      }
      const first = restoreOptions.rebuildOp;
      const rebuild: RebuildOp | undefined = first
        ? (name, args, context) => first(name, args, context) ?? customRebuild?.(name, args, context) ?? null
        : customRebuild;
      const { stacks: next, unresolved } = rebuilt(serialized, rebuild, restoreOptions, logger, branching);
      refill(undoStack, next.undoStack);
      refill(redoStack, next.redoStack);
      forks.replace(next);
      recorder.resumeIdsAt(next.nextEntryId);
      if (base) clearOwn(base.log);
      session?.replaced();
      clock.bump(stepOf('restore'));
      return { restored: true, unresolved };
    },
  };
  HELD_ENTRIES.set(history, { entries: heldEntries, unclosed: journals.unclosed });
  JOURNAL_ACCESS.set(history, {
    // In the order written, which a child's edits between this journal's own can make other than the stacks' order.
    pendingOps: () => inWriteOrder(writes, [
      ...undoStack.map((entry) => ({ halves: entry, entry })),
      ...journals.pending().map(({ halves, coalesceKey, scope }) => ({
        halves: coalesceKey === undefined ? halves : { ...halves, coalesceKey }, ...(scope ? { scope } : {}),
      })),
    ]),
    now,
    record,
    get writes() { return currentWrites(); },
    ...closing({ undoStack, redoStack, forks, clock, selection, logger, writes, applier }),
  });
  return history;
}
