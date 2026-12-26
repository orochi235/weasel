import type { Op } from './op';
import { appliedHalves, stepOf } from './entryOps';
import { createApplier, inverses, type Applier } from './replay';
import type { Halves } from './runs';
import { createStackView } from './stackView';
import { createWalk } from './walk';
import { createVersionClock } from './versionClock';
import { createForks, refill } from './forks';
import { createRecorder } from './recording';
import { createJournalSlot } from './journalSlot';
import { closeScope, takeBack, wroteIn, type WriteScope } from './writeLog';
import { openSession, selectOrPutBack, type OpenSession } from './session';
import {
  entryTouchedIds, snapshot,
  type Entry, type HistoryLogger, type SerializedHistory, type Stacks,
} from './serialized';
import type { PendingCommit } from './journal';
import { HistoryRestoreError, rebuilt, type HistoryRestoreReport, type RebuildOp, type RestoreOptions } from './restore';
import { snapshotFault } from './snapshotShape';
import type { CreateHistoryOptions, History, HistorySelection, RecordEntryOptions } from './historyTypes';

export { touchedIdsOf, withoutSerializedOps } from './serialized';
export type { HistoryLogger, SerializedHistory, SerializedHistoryEntry, SerializedOp, SerializedRun } from './serialized';
export { HistoryRestoreError } from './restore';
export type {
  HistoryRecovery, HistoryRestoreReport, RebuildContext, RebuildOp, RestoreOptions, UnresolvableOp, UnresolvedOp,
} from './restore';
export type {
  EvictedEntry, HistoryEntry, HistoryBranch, History, HistorySelection, HistorySession, HistoryStep, RecordEntryOptions,
  CreateHistoryOptions,
} from './historyTypes';

/** What a journal needs from a history beyond its public surface: both halves
 *  of every applied entry, and a way to record both on its parent. */
interface JournalAccess {
  /** Where this history logs what it writes now: a journal's always, a base history's while a session is open. */
  readonly writes: WriteScope | undefined;
  appliedOps(): ReturnType<typeof appliedHalves>;
  /** `appliedOps`, followed by what the commit of each journal still open here would record. */
  pendingOps(): ReturnType<typeof appliedHalves>;
  /** `applied` is what changed something, when not every forward op did. */
  record(halves: Halves, label: string, options?: RecordEntryOptions, applied?: readonly Op[]): void;
  /** Take back every write logged here or in a journal opened inside, all or none, then select `ids` if any write was
   *  taken back. The stacks stay as they are. */
  takeBack(ids: readonly string[] | undefined): void;
  /** Let go of the entries and the log without applying anything, and answer what tells the listeners. */
  end(): () => void;
  /** Let go of the entries, branches and coalescing run without applying or telling anything, as a commit does once
   *  its parent's entry is captured. */
  release(): void;
}

const JOURNAL_ACCESS = new WeakMap<History, JournalAccess>();

const HELD_ENTRIES = new WeakMap<History, () => Iterable<Entry>>();

/** Every op `history` holds, both halves of each undo, redo, and kept-branch entry, so one in both comes twice. Unlike
 *  `serialize`, it leaves out none that could not be saved. For `@weasel-js/core`. */
export function* _heldOpsInternal(history: History): Generator<Op, void, undefined> {
  const entries = HELD_ENTRIES.get(history);
  if (!entries) throw new Error('Not a history built by createHistory');
  for (const e of entries()) {
    yield* e.forwardOps;
    if (e.baseOps !== e.forwardOps) yield* e.baseOps;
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
  return Math.max(0, limit ?? Infinity);
}

function retentionActions(
  forks: ReturnType<typeof createForks>, redoStack: Entry[], clock: ReturnType<typeof createVersionClock>,
  hostDrop: <T>(drop: () => T) => T,
): Pick<History, 'prune' | 'branches' | 'dropRedo' | 'dropBranch' | 'switchBranch'> {
  return {
    // `onEvict` hears of an eviction once the step that made it is published: after the step's listeners, in turn with
    // any step queued ahead of it.
    prune(t) {
      const evicted = forks.evictBefore(t);
      const notify = forks.takeEvictions();
      if (evicted.length > 0) clock.bump(stepOf('prune', evicted), false, notify);
      else clock.later(notify);
    },
    branches: forks.branches,
    dropRedo() {
      if (redoStack.length === 0) return;
      const dropped = hostDrop(() => forks.retireRedo(forks.forkPoint()));
      clock.bump(stepOf('drop', dropped), false, forks.takeEvictions());
    },
    dropBranch(id) {
      const dropped = hostDrop(() => forks.discard(id));
      const notify = forks.takeEvictions();
      if (dropped) clock.bump(stepOf('drop', dropped), false, notify);
      else clock.later(notify);
    },
    switchBranch(id) {
      const chosen = forks.switchTo(id);
      const notify = forks.takeEvictions();
      if (chosen) clock.bump(stepOf('branch', chosen), false, notify);
      else clock.later(notify);
    },
  };
}

/** What a snapshot saves of `stacks` with `pending` committed on top of them: one entry each, ids from
 *  `stacks.nextEntryId`, the redo stack retired as a push retires it, and the oldest past `limit` cut. */
function withCommits(
  stacks: Stacks, pending: readonly PendingCommit[], { at, branching, limit }: { at: number; branching: boolean; limit: number },
): Stacks {
  if (pending.length === 0) return stacks;
  let id = stacks.nextEntryId;
  const entries = pending.map(({ halves, label, selectionBefore }): Entry => ({
    id: id++, ...halves, label, timestamp: at, pushes: 1, touchedIds: entryTouchedIds(halves.forwardOps, halves.baseOps),
    ...(selectionBefore ? { selectionBefore: [...selectionBefore] } : {}),
  }));
  const forks = new Map([...stacks.forks].map(([from, kept]) => [from, [...kept]]));
  if (branching && stacks.redoStack.length > 0) {
    const from = stacks.undoStack[stacks.undoStack.length - 1]?.id ?? stacks.floorId;
    forks.set(from, [...(forks.get(from) ?? []), [...stacks.redoStack].reverse()]);
  }
  const all = [...stacks.undoStack, ...entries];
  const cut = Math.max(0, all.length - limit);
  return {
    undoStack: all.slice(cut), redoStack: [], forks, floorId: cut > 0 ? all[cut - 1]!.id : stacks.floorId, nextEntryId: id,
  };
}

/** Build an op-batched undo/redo `History`. The adapter is passed to each op's `apply`/`invert`. */
export function createHistory(adapter: unknown, options: CreateHistoryOptions = {}): History {
  return _createHistoryInternal(adapter, options, undefined);
}

/** What a journal does to the history holding its entries as it closes. */
function closing(
  { undoStack, redoStack, forks, clock, selection, logger, writes, stepRuns }: {
    undoStack: Entry[]; redoStack: Entry[]; forks: ReturnType<typeof createForks>; clock: ReturnType<typeof createVersionClock>;
    selection: HistorySelection | undefined; logger: HistoryLogger; writes: WriteScope | undefined; stepRuns: Applier['stepRuns'];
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
      if (!writes) return;
      // With nothing to take back, the selection is left as the user has it.
      const chosen = wroteIn(writes) ? ids : undefined;
      takeBack(writes, stepRuns, () => selectOrPutBack(selection, chosen, logger), logger);
    },
    end() {
      const undone = [...undoStack].reverse();
      undoStack.length = 0;
      redoStack.length = 0;
      if (writes) closeScope(writes);
      // The writes taken back may be other entries' and other journals': what each entry's undo applies nets the same.
      return () => clock.bump(undone.length > 0
        ? stepOf('goto', undone, clock.observed() ? undone.map((e) => inverses(e.baseOps)) : undefined) : undefined);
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
  const selection = options.selection;
  const logger = options.debug ?? SILENT;
  const clock = createVersionClock();
  const journals = createJournalSlot(adapter, {
    coalesceWindowMs, now, debug: logger,
    ...(selection ? { selection } : {}),
  }, clock.seal);

  /** The session open on this base history, if any. */
  let session: OpenSession | undefined;
  /** Where the history logs what it writes now. */
  const currentWrites = (): WriteScope | undefined => writes ?? session?.scope;

  const forks = createForks({ undoStack, redoStack, branching: options.branching ?? false, branchLimit: historyLimit, onEvict: options.onEvict, logger });

  const { applyBatch, stepRuns } = createApplier(adapter, logger);

  const { walkTo, walkOrReturn, reported, readSelection } = createWalk({
    undoStack, redoStack, selection, stepRuns, logger, writes: currentWrites, report: clock.bump,
  });

  const recorder = createRecorder({
    undoStack, forks, clock, applyBatch, readSelection, now, coalesceWindowMs, historyLimit, logger, writes: currentWrites,
  });
  const { pushOrCoalesce, record, recordRan } = recorder;

  const heldEntries = (): Entry[] => [...undoStack, ...redoStack, ...[...forks.state().forks.values()].flat(2)];

  const history: History = {
    ...createStackView(undoStack, redoStack),
    apply(op, label) {
      journals.refuse();
      pushOrCoalesce([op], label ?? op.label ?? '', true);
    },
    applyOps(ops, label) {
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
      const had = undoStack.length > 0 || redoStack.length > 0;
      undoStack.length = 0;
      redoStack.length = 0;
      const changed = forks.reset() || had;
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
    ...retentionActions(forks, redoStack, clock, (drop) => (session ? session.dropping(drop) : drop())),
    heldEntryIds: () => new Set(heldEntries().map((e) => e.id)),
    getVersion: clock.current,
    subscribe: clock.subscribe,
    observe: clock.observe,
    // A journal still open has written to the adapter, so the document saved beside this holds its edits: they are
    // saved as the entries its commit would record, and the state before them stays one undo away.
    serialize: () => snapshot(withCommits(
      { undoStack, redoStack, ...forks.state(), nextEntryId: recorder.nextEntryId() }, journals.pending(),
      { at: now(), branching: options.branching ?? false, limit: historyLimit },
    ), logger),
    recordEntry(ops: Op[], label: string, options?: RecordEntryOptions): void {
      journals.refuse();
      recordRan(ops, label, options);
    },
    nextEntryId: recorder.nextEntryId,
    beginJournal: (opts) => journals.begin(history, opts),
    beginSession() {
      if (writes) throw new Error('beginSession: a journal\'s history takes no session');
      journals.refuse();
      if (session) throw new Error('beginSession: a session is already open on this history');
      session = openSession({
        undoStack, redoStack, forks, clock, stepRuns, selection, logger, now, historyLimit,
        takeId: recorder.takeId, held: heldEntries, reportsEvictions: options.onEvict !== undefined, refuseJournal: journals.refuse, unclosedJournals: journals.unclosed,
        closed: () => { session = undefined; },
      });
      return session.handle;
    },
    activeJournal: journals.active,
    resumeJournal: (journal) => journals.resume(history, journal),
    restore(serialized: SerializedHistory, restoreOptions: RestoreOptions = {}): HistoryRestoreReport {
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
      const { stacks: next, unresolved } = rebuilt(serialized, rebuild, restoreOptions, logger, options.branching ?? false);
      refill(undoStack, next.undoStack);
      refill(redoStack, next.redoStack);
      forks.replace(next);
      recorder.resumeIdsAt(next.nextEntryId);
      session?.replaced();
      clock.bump(stepOf('restore'));
      return { restored: true, unresolved };
    },
  };
  HELD_ENTRIES.set(history, heldEntries);
  JOURNAL_ACCESS.set(history, {
    appliedOps: () => appliedHalves(undoStack),
    pendingOps: () => appliedHalves([...undoStack, ...journals.pending().map((p) => p.halves)]),
    record,
    get writes() { return currentWrites(); },
    ...closing({ undoStack, redoStack, forks, clock, selection, logger, writes, stepRuns }),
  });
  return history;
}
