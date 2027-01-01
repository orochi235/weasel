/** The history engine's public shapes: the controller `createHistory` returns, its options, and the views it hands out. */
import type { Op } from './op';
import type { Journal, BeginJournalOptions } from './journal';
import type { HistoryLogger, SerializedHistory, SerializeOptions } from './serialized';
import type { HistoryRestoreReport, RebuildOp, RestoreOptions } from './restore';

/** Snapshot of an entry handed to `onEvict` when it permanently leaves the
 *  reachable stacks. Ops are live references — read `name`/`args`, don't
 *  mutate. */
export interface EvictedEntry {
  id: number;
  label: string;
  forwardOps: readonly Op[];
  baseOps: readonly Op[];
}

/** Read-only view of a history entry exposed via `History.entries()`. */
export interface HistoryEntry {
  /** Stable monotonic id (preserved across coalesce merges). */
  id: number;
  /** Human-readable label (the `label` arg passed to `applyOps`). */
  label: string;
  /** Push/last-coalesce timestamp (ms). */
  timestamp: number;
  /** How many pushes this entry holds: 1 when it was pushed once, plus one
   *  for every later push coalesced into it. */
  pushes: number;
  /** Set of node ids touched by any op in this entry, as `touchedIdsOf`
   *  reads them from each op's `args`. A restored entry has it too: `restore`
   *  derives it from the rebuilt ops. */
  touchedIds: ReadonlySet<string>;
  /** Selection restored when this entry is undone. */
  selectionBefore?: readonly string[];
  /** Selection restored when this entry is redone. */
  selectionAfter?: readonly string[];
}

/** One future at the current entry, as `History.branches()` lists it. */
export interface HistoryBranch {
  /** The id of the branch's first entry; what `switchBranch` takes. */
  id: number;
  /** The first entry's label and timestamp. */
  label: string;
  timestamp: number;
  /** How many entries run along it from here, nested branches not counted. */
  length: number;
  /** Whether `redo()` would follow it. */
  current: boolean;
}

/** One change to a history's stacks, as `History.observe` reports it.
 *
 * - `'push'` — an entry was added: `applyOps`, `apply`, `recordEntry`, a journal's commit.
 *   A `recordEntry` or a journal's commit that folds into the top entry under its `coalesceKey` is a `'coalesce'`.
 * - `'coalesce'` — a push merged into the entry on top; `applied` holds the ops it brought, and `ops` the
 *   entry's forward ops after it.
 * - `'undo'` / `'redo'` / `'goto'` — the entries walked across, in the order walked. A `goto` that threw
 *   and could not fully recover lists both walks, so an entry can appear twice. A failed
 *   step whose own unwind failed includes the mutations made during the attempt and unwind.
 * - `'branch'` — `switchBranch` made another future the redo stack: its entries, next redo first.
 * - `'prune'` — the undo entries `prune` evicted, oldest first.
 * - `'drop'` — the redo entries `dropRedo` took off the redo stack, next redo first, or the kept entries `dropBranch`
 *   evicted, in time order.
 * - `'clear'` / `'restore'` — the stacks were replaced wholesale; no entries.
 * - `'discard'` — a session's edits were taken back ({@link HistorySession.discard}): the entries it took off the
 *   stacks for good, each with nothing `applied`, and `applied` beside them holding every op it applied.
 */
export interface HistoryStep {
  kind: 'push' | 'coalesce' | 'undo' | 'redo' | 'goto' | 'branch' | 'prune' | 'drop' | 'clear' | 'restore' | 'discard';
  /** Ops are live references — read `name`/`args`, don't mutate. */
  entries: readonly {
    id: number;
    label: string;
    /** The entry's forward ops: what a redo of it would apply. */
    ops: readonly Op[];
    /** The entry's base ops: what an undo of it inverts. The same list as `ops` unless something coalesced. */
    baseOps: readonly Op[];
    /** What this step applied for the entry, in the order applied: a push's or a
     *  coalesce's ops, a redo's forward ops, an undo's inverses. Applying them, in
     *  order, to a copy of the state the step started from makes the step's change.
     *  Empty for a step that moved the stacks without applying anything. */
    applied: readonly Op[];
  }[];
  /** The redo entries a push took off the redo stack, next redo first: evicted, or kept as a branch where the
   *  history branches. Absent when it took none. */
  retired?: HistoryStep['entries'];
  /** What the step applied for no entry, in order: applying it to a copy of the state the step started from makes the
   *  step's change. A `'discard'` has it, and so does a canceled journal's `'goto'` that took back only edits no entry
   *  held, such as what a push that threw had left behind; that one lists no entries. Absent otherwise, when the
   *  entries say what each applied. */
  applied?: readonly Op[];
}

/**
 * What a history records of the edits made on it from one moment, so they can be taken back together: the edits of a
 * soft mode left unjournaled, which each land on the history as their own entry. Opened by
 * {@link History.beginSession}.
 *
 * The history logs each op that changed something as it runs, before any listener hears of it, whatever made it: a
 * push, a coalesce, an undo or redo, a journal opened while the session is open.
 */
export interface HistorySession {
  /**
   * Take back every edit made since the session opened, all of them or none, put the selection back as it was then,
   * and close the session. The entries pushed since leave the history without passing through its redo stack or a
   * branch, and the ones it held at the start come back whole, selections included, where they were: the undo and
   * redo stacks and the kept branches stand as they did, an entry already reported to `onEvict` coming back under a
   * new id. Listeners hear one `'discard'` step once it is all done, and a discard asked for meanwhile does nothing.
   *
   * Where the history cannot reach the start, because the floor beneath its undo stack rose past an edit of the
   * session's or it was cleared or restored, the edits it cannot reach are taken back by one entry labeled
   * `Discard`, which one undo makes again, and the redo stack is left empty. Entries the host dropped itself
   * (`dropRedo`, `dropBranch`) stay dropped.
   *
   * An edit made through a journal that was already open when the session began is taken back as any other. Once such
   * a journal has been committed or canceled, its edits from before the session go on the undo stack as one entry
   * under the label it was opened with, over the entries held at the start, taking the redo stack as a push does. One
   * still suspended with nothing written since the session began is left as it is.
   *
   * Throws while a journal is active, and while one opened or edited since the session began is suspended; it stays
   * open then. When an op throws, what was taken back is made again and the session stays open.
   */
  discard(): void;
  /** Stop recording and close the session, keeping its edits. */
  end(): void;
  /** Whether it is still recording: neither discarded nor ended. */
  isOpen(): boolean;
  /** Whether a discard now would have edits to take back: the session is open and has recorded an edit, an undo or
   *  redo among them, since it began. */
  holdsEdits(): boolean;
}

/** Op-batched undo/redo controller returned by `createHistory`. */
export interface History {
  /** Throws while a journal is active, as `undo` does: an entry pushed beneath the journal's edits would
   *  sit below its commit though it ran after them. */
  apply(op: Op, label?: string): void;
  /** Throws while a journal is active, as `apply` does. */
  applyOps(ops: Op[], label: string): void;
  /** Throws while a journal is active: the journal's edits sit over this stack's top. */
  undo(): void;
  /** Throws while a journal is active, as `undo` does. */
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Number of entries on the undo stack (O(1); `entries().undo.length`
   *  without materializing the views). */
  undoDepth(): number;
  /** Number of entries on the redo stack (O(1)). */
  redoDepth(): number;
  clear(): void;
  /** Snapshot of the current undo + redo stacks. `undo` is oldest→newest
   *  (i.e. the last element is what `undo()` would pop next); `redo` is
   *  also oldest→newest from the user's perspective (i.e. the *first*
   *  element is what `redo()` would pop next — see implementation note).
   *  Freshly built on each call, and readonly so that stays true. */
  entries(): { undo: readonly HistoryEntry[]; redo: readonly HistoryEntry[] };
  /** Walk the history forward/back until exactly `n` entries are on the
   *  undo stack (0 ≤ n ≤ entries().undo.length + entries().redo.length).
   *  Equivalent to repeated `undo()`/`redo()` calls but doesn't bother
   *  rebuilding entry snapshots between steps. No-op if already at `n`. Throws
   *  a `RangeError` for an `n` that is not a whole number in that range.
   *  If an op throws, history attempts to return to the starting depth and selection.
   *  If writing the selection throws during a move, the completed moves stay applied and
   *  are reported, as with `undo` and `redo`. Throws while a journal is active. */
  goto(n: number): void;
  /** The `timestamp` of entry `i`, counting in time order through the undo
   *  stack and on into the redo stack, so `timestampAt(undoDepth())` is the
   *  next redo's. `undefined` outside the entries. Allocates nothing. */
  timestampAt(i: number): number | undefined;
  /** The undo depth at which every entry stamped at or before `t` is applied
   *  and none after it: `goto(depthAt(t))` seeks the history to `t`, either
   *  way. Assumes stamps never decrease in time order, which holds while
   *  `now()` does not run backward between pushes. */
  depthAt(t: number): number;
  /** Evict the oldest undo entries stamped before `t`, reporting each through
   *  `onEvict` — retention by age, beside `historyLimit`'s by count. Redo
   *  entries are never pruned: they are a future still reachable. */
  prune(t: number): void;
  /** Take the redo stack away, leaving the undo stack as it is: what a push
   *  does to it, for a caller whose new change landed somewhere this history
   *  does not record. A branching history keeps it as a branch; otherwise its
   *  entries are evicted. No-op with nothing to redo. */
  dropRedo(): void;
  /** The futures that fork from the current entry, oldest first: the redo
   *  stack, marked `current`, and any a branching history kept. Empty when
   *  there is nothing to redo and nothing was kept. */
  branches(): readonly HistoryBranch[];
  /** Evict entry `id` of a kept branch and those after it, wherever the branch forks from, reporting them and every
   *  branch forking from them through `onEvict`: for a caller that replaced the entry and would otherwise leave the
   *  superseded version as an alternate future. The id a branch goes by is its first entry's, so that evicts it whole.
   *  Neither stack changes, and the redo stack is not a kept branch; no-op when no kept branch holds `id`. Optional, so a history that never branches need not answer. */
  dropBranch?(id: number): void;
  /** Delay the kept-branch limit until the returned release is called, so a synchronous replacement can retire
   *  its old branch before older branches are counted for eviction. Always release when the replacement settles. */
  deferBranchLimit?(): () => void;
  /** The id of every entry the history holds: on the undo stack, on the redo stack, and in each kept branch, one
   *  forking from another included. An entry `serialize` leaves out is among them. For a caller keeping something
   *  beside each entry, which may let go of an id once it is not here. Optional, so a history that never branches
   *  need not answer: `entries()` is then all it holds. */
  heldEntryIds?(): ReadonlySet<number>;
  /** Make the branch `id` the redo future, keeping the one it replaces. Applies
   *  nothing — both start from where the history stands. Throws when no branch
   *  of that id forks from the current entry. */
  switchBranch(id: number): void;
  /** Monotonic counter bumped on every change to the stacks: each step `observe`
   *  reports. Cheap to read; callers use it as a React dep to detect changes. */
  getVersion(): number;
  /** End the current coalescing run: the next entry is pushed fresh even if
   *  its keys match the top entry and it lands inside the window. For a
   *  caller that changed state the stack does not know about, so an entry
   *  coalesced across that change would undo past it. */
  seal(): void;
  /** Subscribe to history changes. Fires whenever `getVersion` bumps.
   *  Returns an unsubscribe fn. */
  subscribe(listener: () => void): () => void;
  /** Hear what each change was, after the stacks have changed and before
   *  `subscribe`'s listeners run. A step that changed nothing reports
   *  nothing. Returns the unsubscribe. */
  observe(listener: (step: HistoryStep) => void): () => void;
  /** Snapshot the undo + redo stacks as `(name, args)` pairs — see
   *  `SerializedHistory` for what that takes to store. An entry with an op
   *  missing a `name` can't round-trip, and neither can anything that is only
   *  reached by stepping across it: the snapshot keeps the undo entries newer
   *  than the last such entry, the redo entries nearer than the first, and
   *  the branches forking from an entry it kept. The rest is counted in
   *  `droppedEntries`. A `sessionOnly` op is left out and cuts nothing. A journal still open, active or suspended,
   *  is saved as the entry its commit would record, with any journal open inside it folded in, and the redo stack
   *  goes as that commit's push would take it. Where this history wrote after an open journal did, or open journals wrote
   *  by turns, the save instead follows the order the writes were made, so every undo of the restored history lands on
   *  a state the document was in: this history's entries keep their ids and labels, a journal that wrote on both sides
   *  of another write is saved as an entry per stretch, and an undo or redo across a journal's edits is saved as the
   *  write it was. The redo stack is then left out if this history wrote after an open journal did, and goes as a push
   *  would take it if only the journals wrote. Each journal's entry is stamped with the time of its last edit there,
   *  held between its neighbors' stamps, and an entry saved below an older one takes that one's stamp, so
   *  the saved stamps stay in order. The live commit still
   *  records one entry on top, so there a save differs from committing first. The in-memory stacks aren't modified. `options.keepSessionOnly` keeps the `sessionOnly` ops too, saved as any other
   *  op. */
  serialize(options?: SerializeOptions): SerializedHistory;
  /** Replace the current undo + redo stacks with the deserialized contents
   *  of `snapshot`, each op rebuilt through the `rebuildOp` option. An op
   *  nothing rebuilds makes a strict restore (the default) throw
   *  `HistoryRestoreError`, leaving the history as it was; a best-effort one
   *  puts a placeholder that changes nothing in its place and lists it in the
   *  report. A snapshot of the wrong shape (one storage corrupted) is refused
   *  whole: a strict restore throws `HistoryRestoreError`, a best-effort one
   *  warns and reports `restored: false`. Bumps `version` and notifies
   *  subscribers exactly once. Throws while a journal opened on it is open,
   *  suspended ones included, before reading the snapshot. */
  restore(snapshot: SerializedHistory, options?: RestoreOptions): HistoryRestoreReport;
  /** Push an entry whose ops have already been applied to the adapter.
   *  Unlike `applyOps`, does NOT call `op.apply()`, so it records changes made
   *  outside the history without re-mutating the scene. An op naming what it `caused` is recorded as those ops, as
   *  `applyOps` records it. Throws while a journal is active, as `apply` does. */
  recordEntry(ops: Op[], label: string, options?: RecordEntryOptions): void;
  /** Concatenated forwardOps of every undo-stack entry, in order. Snapshot
   *  of "what changes are currently applied via this history", for a caller
   *  that wants to diff against a baseline. A coalesced entry's forward ops do
   *  not invert back to its start, so these are not a way to record a session
   *  elsewhere: `Journal.commit` does that. */
  allForwardOps(): Op[];
  /** The id that will be assigned to the *next* pushed entry. Stable
   *  monotonic counter; callers use it to tag a fork point (see Journal). */
  nextEntryId(): number;
  /** Open a scoped sub-history. All apply/undo/redo on the returned Journal
   *  affect the same adapter; on commit, the Journal's net forward ops are
   *  flushed to this History as one entry. */
  beginJournal(opts: BeginJournalOptions): Journal;
  /** Run `write`, which is synchronous, and return what it returns: every `apply`, `applyOps`, and `recordEntry` made
   *  on this history inside it lands in one entry labeled `label`, pushed as `write` returns; none when they changed
   *  nothing. Labels and options given inside are dropped, and listeners hear one step. With `coalesceKey` it folds
   *  into the entry on top as `recordEntry` does under that key. When `write` throws, its edits are taken back, the
   *  selection too, and nothing is recorded; an op that throws as it is taken back leaves them applied, as an entry.
   *  Either way the error propagates.
   *
   *  A batch inside another joins its entry, and a throw out of it takes back its own edits only. `undo`, `redo`,
   *  `goto`, `clear`, `prune`, `dropRedo`, `dropBranch`, `switchBranch`, `restore`, `beginJournal`, `resumeJournal`,
   *  `beginSession`, and a session's `discard` throw inside one, and reads such as `entries` answer the stacks without
   *  it. Throws while a journal is active, as `apply` does. */
  batch<T>(label: string, write: () => T, options?: HistoryBatchOptions): T;
  /** Record every edit made on this history from now, so that they can be taken back together. Throws while a
   *  journal is active or another session is open. */
  beginSession(): HistorySession;
  /** Re-activate a suspended journal. Throws if the journal was committed or
   *  cancelled (those are terminal), or if a different journal is currently
   *  active — at most one journal writes to the adapter at a time, on resume
   *  as well as on open. Staleness checking is the caller's
   *  responsibility — consult `journal.forkedAtEntryId` against
   *  `nextEntryId()` and your own op-semantic rules to decide whether
   *  to resume or discard before calling this. */
  resumeJournal(journal: Journal): void;
  /** The journal open on this history now, which applies and undoes in its place, or null: the innermost
   *  one when a journal is open inside another. Optional, so a history that never journals need not answer. */
  activeJournal?(): Journal | null;
  /** Listen for a change to the journal directly open on this history. Returns an unsubscribe. */
  observeJournal?(listener: () => void): () => void;
}

/** Read/write access to whatever holds the caller's selection. The engine
 *  stores the ids it is handed and hands them back on the way past; it
 *  attaches no meaning to them and never records a selection change as an
 *  entry of its own. */
export interface HistorySelection {
  get(): readonly string[];
  set(ids: readonly string[]): void;
}

/** Options for `History.batch`. */
export interface HistoryBatchOptions {
  /** Fold the batch's entry into the one on top when that one carries the same key and nothing has happened since: no
   *  other push, step, or `seal`. Undo then returns to the state before the first of them. */
  coalesceKey?: string;
}

/** Options for `recordEntry`. */
export interface RecordEntryOptions {
  /** Selection as of before the already-applied ops ran. `recordEntry` is
   *  called after the fact, so the live selection has moved on by then and
   *  the engine cannot sample it — a caller that wants undo to restore the
   *  selection captures it when the batch opens and passes it here. */
  selectionBefore?: readonly string[];
  /** Fold these ops into the entry on top when it was recorded under the same key and nothing has
   *  happened since: no other push, step, or `seal`. Undo then returns to the state before the
   *  first of them. Unlike an op's own key this needs no coalesce window; `seal` ends the run. */
  coalesceKey?: string;
  /** Fold these ops into the entry on top as an `applyOps` push of them would: when its ops carry the same
   *  coalesce keys and the history's coalesce window is still open. Recorded on their own, they leave that window
   *  open for the next push. Ignored when `coalesceKey` is given. */
  coalesceByOpKeys?: boolean;
}

/** Options for `createHistory`. */
export interface CreateHistoryOptions {
  /** Window (ms) within which a new entry may merge into the previous one
   *  via matching `Op.coalesceKey`, which keeps its first batch to undo and
   *  its latest to redo, so those ops write absolute values. Defaults to `0` (no coalescing — every
   *  `applyOps` pushes a discrete entry). Recommended: ~500ms for typical
   *  rapid-input UX (nudge, per-keystroke text edits). The window resets on
   *  each successful coalesce, so a sustained burst keeps merging, and closes
   *  on any other history operation — only the entry the last push created is
   *  ever a merge target. A function is called at each push, so the window
   *  can follow a setting that changes after the history is made. */
  coalesceWindowMs?: number | (() => number);
  /** Clock injection point for tests. Defaults to `Date.now`. */
  now?: () => number;
  /** Where the caller's selection lives. Supplied, each entry records the
   *  selection around it and undo / redo / goto restore it; omitted, the
   *  engine never reads or writes selection at all. */
  selection?: HistorySelection;
  /** Maximum undo-stack depth. When a push overflows the cap the oldest
   *  entry is evicted (reported via `onEvict`) and can no longer be undone.
   *  With `branching`, it also caps the entries the kept branches hold
   *  together: past it, the oldest branch is evicted, with every branch forking from it.
   *  `0` disables the undo stack entirely — every push is evicted
   *  synchronously (negative values are clamped to `0`; `NaN` throws a `RangeError`). Default: unbounded. */
  historyLimit?: number;
  /** Fired after the history publishes the operation, once per entry that permanently leaves it: undo entries
   *  evicted by `historyLimit` or `prune`, the entries of every branch evicted
   *  with them or past `historyLimit`, and, without `branching`, the redo
   *  entries a push, `recordEntry` or `dropRedo` drops (with it, those are kept as a branch).
   *  NOT fired by `clear()` or `restore()` — those wholesale-replace the
   *  history and the caller already knows. Note `restore()` does not enforce
   *  `historyLimit` either: a restored snapshot may exceed the cap, which
   *  re-applies (evicting via `onEvict`) on the next push. */
  onEvict?: (entry: EvictedEntry) => void;
  /** Keep the redo future when a push is made while there is one, as a branch
   *  `branches()` lists and `switchBranch` returns to, instead of dropping it.
   *  Undo and redo still walk one line, the current branch. An entry evicted by
   *  `historyLimit` or `prune` takes along the branches forking from the state
   *  before it, which nothing can return to; the ones forking from the state
   *  it leaves stay, at the bottom of the undo stack. Without it, `restore()` drops a
   *  snapshot's branches. Default `false`. */
  branching?: boolean;
  /** How `restore()` turns a serialized op back into a live one. This engine
   *  knows nothing of any op registry; `@weasel-js/core`'s `createHistory`
   *  supplies its host's. Return `null` for a name it does not know, or an
   *  `UnresolvableOp` for one it knows but cannot make usable; either is
   *  reported, and refused by a strict restore. Without a hook every op is
   *  unknown.
   *
   *  May be invoked more than once per entry with the same `(name, args)` —
   *  once per op for `forwardOps` and again for `baseOps` (the same array
   *  until a coalesce splits them). A throwing hook aborts `restore()`, which
   *  leaves the history as it was. */
  rebuildOp?: RebuildOp;
  /** Diagnostics sink. Omitted, the engine is silent — it deliberately owns no
   *  logging utility, so that this package depends on nothing. `@weasel-js/core`'s
   *  `createHistory` wrapper routes these into the kit's `history` debug
   *  namespace, which `localStorage.setItem('weasel.debug', 'history')` turns on. */
  debug?: HistoryLogger;
}
