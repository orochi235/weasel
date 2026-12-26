import { createEmitter } from '@weasel-js/registry';
import type { Op } from './op';
import { appliedIn, closeScope, openScope, steppedOps, type TakenBack, type WriteScope } from './writeLog';
import { stepOf } from './entryOps';
import { holdingSkips } from './heldSkips';
import type { Entry } from './serialized';
import type { Halves } from './runs';
import { _createHistoryInternal, _journalAccessInternal, type CreateHistoryOptions, type History, type HistoryEntry, type HistoryStep, type RecordEntryOptions } from './history';

const RESUMERS = new WeakMap<Journal, () => void>();
/** A journal opened inside another, to the one it was opened in. */
const ENCLOSING = new WeakMap<Journal, Journal>();

/** Each journal handle that stands in for another → the one it stands in for: a scene's over the history's own, an
 *  editing session's over its scene's. */
const STANDS_FOR = new WeakMap<Journal, Journal>();

/** Note that `handle` stands in for `journal`, and answer `handle`. Not part of the public API. */
export function _standingForInternal(handle: Journal, journal: Journal): Journal {
  STANDS_FOR.set(handle, journal);
  return handle;
}

/** The history's own journal under `handle`, which it knows journals by. Not part of the public API. */
export function _ownJournalInternal(handle: Journal): Journal {
  let at = handle;
  for (let next = STANDS_FOR.get(at); next !== undefined; next = STANDS_FOR.get(at)) at = next;
  return at;
}

/** Whether `j` is open, active or suspended: not yet committed or cancelled. Not part of the public API. */
export function _journalUnclosedInternal(j: Journal): boolean {
  return RESUMERS.has(j);
}

/** Throw when a journal other than `except` is active on a history. Not part of the public API. */
export function _refuseWhileActiveInternal(active: Journal | null, except?: Journal): void {
  if (active !== null && active !== except && active.isActive()) {
    throw new Error('A journal is already active — commit, cancel, or suspend it first');
  }
}

interface Parts {
  /** The history it was opened on. */
  owner: History;
  /** The history holding its own entries. */
  inner: History;
  /** The journals opened inside it and not yet closed, in the order they were opened. */
  children: Set<Journal>;
  /** The label its commit gives the entry it flushes when called without one. */
  label: string;
  /** The selection its commit's entry restores: the one it opened under. */
  selectionBefore: readonly string[] | undefined;
  /** It has been suspended. */
  sealsParent(): boolean;
  /** Close it as canceled, along with its entries, and answer what tells its listeners. */
  end(): (steps: readonly HistoryStep[]) => void;
}

const PARTS = new WeakMap<Journal, Parts>();

/** `j`, then every journal still open inside it, each after the one it was opened in. */
function openWithin(j: Journal): Parts[] {
  const parts = PARTS.get(j)!;
  return [parts, ...[...parts.children].flatMap(openWithin)];
}

/**
 * Commit every journal still open inside `journal`, innermost first and each under the label it was opened with,
 * resuming a suspended one to commit it, so that `journal` itself can commit: their edits are kept, landing in
 * `journal`, which stays open. `journal` may be a handle that stands in for one, as a scene's does. Throws, having
 * committed none, when `journal` is suspended with one open inside it: resume it first. A journal that refuses to
 * commit throws, and those not reached yet stay open.
 */
export function commitJournalsWithin(journal: Journal): void {
  const own = _ownJournalInternal(journal);
  const parts = PARTS.get(own);
  if (!parts) return;
  // Newest first, but the active one before any: a suspended one resumes only once none beside it is active.
  const children = [...parts.children].reverse().sort((a, b) => Number(b.isActive()) - Number(a.isActive()));
  for (const child of children) {
    if (!child.isActive()) own.resumeJournal(child);
    commitJournalsWithin(child);
    child.commit();
  }
}

/** The journal open inside `j` now, which applies and undoes in its place, or null. Not part of the public API. */
export function _openInsideInternal(j: Journal): Journal | null {
  return PARTS.get(j)?.inner.activeJournal?.() ?? null;
}

/** Whether `j`, or a journal it was opened inside, was opened on `history`. */
function hangsFrom(j: Journal, history: History): boolean {
  for (let at: Journal | undefined = j; at !== undefined; at = ENCLOSING.get(at)) {
    if (PARTS.get(at)?.owner === history) return true;
  }
  return false;
}

/** Resume `j` through the history it was opened on when that is not `by`, and say whether it did.
 *  Not part of the public API. */
export function _resumedByOwnerInternal(j: Journal, by: History): boolean {
  const owner = PARTS.get(j)?.owner;
  if (owner === undefined || owner === by) return false;
  const enclosing = ENCLOSING.get(j);
  if (enclosing === undefined || !hangsFrom(enclosing, by)) throw new Error('This journal was opened on another history — resume it through that one');
  if (!enclosing.isActive()) throw new Error('The journal this one was opened inside is not active');
  owner.resumeJournal(j);
  return true;
}

/** What `j`'s commit hands the history it was opened on, were it and every journal open inside it committed now,
 *  innermost first; null when they have applied nothing. Not part of the public API. */
export function _pendingCommitInternal(j: Journal): PendingCommit | null {
  const parts = PARTS.get(j);
  if (!parts) return null;
  const access = _journalAccessInternal(parts.inner);
  const { coalesceKey, ...halves } = access.pendingOps();
  if (halves.forwardOps.length === 0) return null;
  const scope = access.writes;
  return {
    halves, label: parts.label, sealsParent: parts.sealsParent(),
    ...(parts.selectionBefore ? { selectionBefore: parts.selectionBefore } : {}),
    ...(coalesceKey !== undefined ? { coalesceKey } : {}), ...(scope ? { scope } : {}),
  };
}

/** Where `j` logs what it writes. Not part of the public API. */
export function _journalScopeInternal(j: Journal): WriteScope {
  return _journalAccessInternal(PARTS.get(j)!.inner).writes!;
}

/** Everything a journal's commit tells the history around it, which a save with the journal open records the same way.
 *  Not part of the public API. */
export interface PendingCommit {
  halves: Halves;
  label: string;
  /** Closing the journal ends the parent's coalescing run first, so the commit folds into nothing there. */
  sealsParent: boolean;
  selectionBefore?: readonly string[];
  /** The key every entry it holds was recorded under, which its commit continues on the parent. */
  coalesceKey?: string;
  /** Where it logs what it writes. */
  scope?: WriteScope;
}

/** Whether `j` stepping aside or closing ends its parent's coalescing run: once suspended, its edits may lie beneath
 *  entries pushed since. Not part of the public API. */
export function _sealsParentInternal(j: Journal): boolean {
  return PARTS.get(j)?.sealsParent() ?? false;
}

/** `taken`, newest first as a take-back moved it, as `'goto'` steps: one per stretch of writes made
 *  in the same scope, each listing the entries its writes were of, with what was applied for each. A write naming no
 *  entry counts toward the entry beside it, and a stretch of nothing else has what it applied on the step itself. */
function cancelSteps(taken: TakenBack): { scope: WriteScope; step: HistoryStep }[] {
  const steps: { scope: WriteScope; groups: { entry: Entry | undefined; applied: Op[] }[] }[] = [];
  for (const { runs, back, scope, entry } of taken) {
    let stretch = steps[steps.length - 1];
    if (stretch?.scope !== scope) steps.push(stretch = { scope, groups: [] });
    const last = stretch.groups[stretch.groups.length - 1];
    const ops = steppedOps(runs, back);
    if (last && (entry === undefined || last.entry === undefined || last.entry === entry)) {
      last.entry ??= entry;
      last.applied.push(...ops);
    } else stretch.groups.push({ entry, applied: ops });
  }
  return steps.map(({ scope, groups }) => {
    const named = groups.filter((g): g is { entry: Entry; applied: Op[] } => g.entry !== undefined);
    const step = stepOf('goto', named.map((g) => g.entry), named.map((g) => g.applied));
    return { scope, step: named.length > 0 ? step : { ...step, applied: groups.flatMap((g) => g.applied) } };
  });
}

/** Called by `history.resumeJournal`. Not part of the public API. */
export function _resumeJournalInternal(j: Journal): void {
  const r = RESUMERS.get(j);
  if (!r) throw new Error('Journal is not resumable (already committed or cancelled)');
  r();
}

/** Options for `history.beginJournal()`. */
export interface BeginJournalOptions {
  /** Label for the single parent-history entry the journal flushes on commit, unless
   *  `commit` names another. */
  label: string;
  /** Caller-supplied tag naming what this journal is scoped to — typically the
   *  id of the node being edited. The history layer only carries it; callers
   *  read it back off the journal to decide whether a suspended journal
   *  matches what they are about to edit. */
  targetId?: string;
  /** Coalesce window for the journal's own entries, as
   *  `CreateHistoryOptions.coalesceWindowMs`. Defaults to the parent's. */
  coalesceWindowMs?: CreateHistoryOptions['coalesceWindowMs'];
}

/**
 * A scoped sub-history forked from a `History`, opened by
 * `history.beginJournal()`. Applies, undoes and redoes against the same
 * adapter as its parent, but keeps its entries to itself: `commit` flushes the
 * journal's applied ops to the parent as one entry, `cancel` rewinds them
 * and contributes nothing. Use it when a self-contained editing session (a
 * text edit, a modal drag) should collapse to a single step in the parent's
 * undo stack while still offering undo *within* the session.
 *
 * A journal is active, suspended or closed. `commit` and `cancel` are
 * terminal; `suspend` lets the parent be used again and can be reversed with
 * `history.resumeJournal()`. Every method that changes its entries or its
 * state throws when the journal is not active; `seal`, which only ends a
 * coalescing run, does not, and `dropRedo`, which applies nothing, throws
 * only once the journal is closed.
 */
export interface Journal {
  readonly targetId: string | undefined;
  readonly forkedAtEntryId: number;

  /** As `History.applyOps`, for the journal's own entries. */
  applyOps(ops: Op[], label: string): void;
  /** As `History.recordEntry`, for the journal's own entries: ops that have already applied. */
  recordEntry(ops: Op[], label: string, options?: RecordEntryOptions): void;
  undo(): void;
  redo(): void;
  /** As `History.dropRedo`, for the journal's own entries: the redo stack's entries are evicted. It runs on a
   *  suspended journal too, since it applies nothing, so a change made over the journal can drop what it would redo
   *  once resumed; it throws once the journal is closed. */
  dropRedo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  entries(): { undo: readonly HistoryEntry[]; redo: readonly HistoryEntry[] };
  /** As `History.seal`, for the journal's own entries. */
  seal(): void;
  /** As `History.observe`, for the journal's own entries: each push, coalesce, undo and redo inside it. */
  observe(listener: (step: HistoryStep) => void): () => void;
  /** Open a journal inside this one, as `History.beginJournal` does on a
   *  history: its commit lands here as one entry, and its cancel leaves this
   *  journal as it was. */
  beginJournal(opts: BeginJournalOptions): Journal;
  /** Resume a journal opened inside this one and suspended, as `History.resumeJournal` does on a history. Throws
   *  when this journal is not active. */
  resumeJournal(journal: Journal): void;
  /** Counter bumped on every change a reader of this journal could see: an
   *  apply, undo, redo or coalesce inside it, and every lifecycle transition
   *  (`isActive` changes). Pairs with `subscribe` for `useSyncExternalStore`. */
  getVersion(): number;
  /** Fires whenever `getVersion` bumps. Returns an unsubscribe fn. */
  subscribe(listener: () => void): () => void;

  // Lifecycle
  /** Flushes the journal to its parent as one entry labeled `label`, or the label it was opened with, which holds
   *  everything the journal left in the document, what a push or an undo that threw could not put back included. A
   *  session made only of entries recorded under one `coalesceKey` instead folds into the parent's top entry
   *  when that one carries the key and its run is still open, keeping that entry's label. Throws while a
   *  journal opened inside this one is still active or suspended, and when the clock throws, leaving the journal
   *  open as it was. */
  commit(label?: string): void;
  /** Takes back every edit made in this journal or in one opened inside it since it opened, newest first, and closes
   *  it along with the journals still open inside it, suspended ones included. When an op throws, the edits taken back
   *  are made again and every one of those journals stays open as it was. */
  cancel(): void;
  /** Throws while a journal opened inside this one is active. */
  suspend(): void;
  isActive(): boolean;
}

/** A journal's methods over its own entries, which `inner` holds: those that change them ask `requireActive` first,
 *  and `dropRedo`, which applies nothing, asks only `requireOpen`. */
function entryMethods(inner: History, requireActive: () => void, requireOpen: () => void): Pick<
  Journal, 'applyOps' | 'recordEntry' | 'undo' | 'redo' | 'dropRedo' | 'canUndo' | 'canRedo' | 'entries' | 'seal' | 'observe'
> {
  return {
    applyOps(ops, label) {
      requireActive();
      inner.applyOps(ops, label);
    },
    recordEntry(ops, label, options) {
      requireActive();
      inner.recordEntry(ops, label, options);
    },
    undo() {
      requireActive();
      inner.undo();
    },
    redo() {
      requireActive();
      inner.redo();
    },
    dropRedo() {
      requireOpen();
      inner.dropRedo();
    },
    canUndo: () => inner.canUndo(),
    canRedo: () => inner.canRedo(),
    entries: () => inner.entries(),
    seal: () => inner.seal(),
    observe: (listener) => inner.observe(listener),
  };
}

/** Internal factory used by `createHistory`'s `beginJournal` method.
 *  Not exported via the package's `index.ts` — callers go through
 *  `history.beginJournal()`. */
export function createJournalInternal(
  parent: History,
  adapter: unknown,
  opts: BeginJournalOptions,
  /** Hears the journal become active again, suspend, or close. */
  onState?: (state: 'active' | 'suspended' | 'closed') => void,
  inherited: Pick<CreateHistoryOptions, 'coalesceWindowMs' | 'now' | 'debug' | 'selection'> = {},
): Journal {
  const writes = openScope(_journalAccessInternal(parent).writes);
  const inner = _createHistoryInternal(adapter, {
    ...inherited,
    ...(opts.coalesceWindowMs !== undefined ? { coalesceWindowMs: opts.coalesceWindowMs } : {}),
  }, writes);
  const selection = inherited.selection;
  let version = 0;
  const changed = createEmitter();
  function bump(): void {
    version++;
    changed.emit();
  }
  inner.subscribe(bump);
  const forkedAtEntryId = parent.nextEntryId();
  // The whole session collapses to one parent entry, so the selection that
  // entry restores is the one the session opened under — not whatever the
  // last keystroke left.
  const selectionBefore = selection ? [...selection.get()] : undefined;
  type State = 'active' | 'suspended' | 'closed';
  let state: State = 'active';
  let suspendedOnce = false;
  const targetId = opts.targetId;
  const children = new Set<Journal>();
  const close = () => {
    state = 'closed';
    RESUMERS.delete(journal);
    const enclosing = ENCLOSING.get(journal);
    if (enclosing) PARTS.get(enclosing)?.children.delete(journal);
    onState?.('closed');
  };
  const requireActive = () => { if (state !== 'active') throw new Error('Journal is not active'); };
  const requireOpen = () => { if (state === 'closed') throw new Error('Journal is closed'); };
  const journal: Journal = {
    targetId,
    forkedAtEntryId,

    ...entryMethods(inner, requireActive, requireOpen),
    beginJournal(nested: BeginJournalOptions): Journal {
      requireActive();
      const child = inner.beginJournal(nested);
      ENCLOSING.set(child, journal);
      children.add(child);
      return child;
    },
    resumeJournal(child: Journal): void {
      requireActive();
      inner.resumeJournal(child);
    },
    getVersion: () => version,
    subscribe: changed.subscribe,
    commit(label: string = opts.label): void {
      requireActive();
      // Its ops are applied but recorded nowhere this commit reads.
      if (children.size > 0) throw new Error('A journal inside this one is still active or suspended — commit or cancel it first');
      const made = _pendingCommitInternal(journal);
      // Read from the log: an op kept for replay may have reported a no-op, and a coalesced entry's latest op need not
      // be the one that made its change.
      const applied = appliedIn(writes);
      const into = _journalAccessInternal(parent);
      // Read before anything closes, so a commit whose clock throws leaves the journal as it was.
      const at = made ? into.now() : 0;
      // Closed first: the parent's listeners hear the push and may edit the parent in turn.
      close();
      // Its own entries are the parent's now; a handle kept to read the closed journal must not pin them.
      _journalAccessInternal(inner).release();
      if (!made) closeScope(writes);
      // Its writes stay in the log the journals around it share, that entry's before any listener can save.
      else into.record(made.halves, label, at, made, applied, (entry) => closeScope(writes, entry));
      bump();
    },
    cancel(): void {
      requireActive();
      // Skips met taking the writes back are delivered once every journal has closed and been heard of.
      holdingSkips(() => {
        const open = openWithin(journal);
        const scopes = new Map(open.map((parts) => [_journalAccessInternal(parts.inner).writes!, parts]));
        // It rewinds to the state it opened in, so it restores the selection it opened under, as its commit's entry would.
        const taken = _journalAccessInternal(inner).takeBack(selectionBefore);
        // None heard of until all have closed: a listener may edit the history around them.
        const tells = new Map(open.reverse().map((parts) => [parts, parts.end()]));
        // Each journal hears the writes taken back of it, a step per stretch of them, in the order they were taken back.
        const told = new Set<Parts>();
        for (const { scope, step } of cancelSteps(taken)) {
          const parts = scopes.get(scope)!;
          told.add(parts);
          tells.get(parts)!([step]);
        }
        for (const [parts, tell] of tells) if (!told.has(parts)) tell([]);
      });
    },
    suspend(): void {
      requireActive();
      // It would go on writing to the adapter while the history counts no journal open.
      if ([...children].some((c) => c.isActive())) throw new Error('A journal inside this one is still active — commit, cancel, or suspend it first');
      inner.seal();
      state = 'suspended';
      suspendedOnce = true;
      onState?.('suspended');
      bump();
    },
    isActive(): boolean {
      return state === 'active';
    },
  };

  PARTS.set(journal, {
    owner: parent,
    inner,
    children,
    label: opts.label,
    selectionBefore,
    sealsParent: () => suspendedOnce,
    end() {
      close();
      return _journalAccessInternal(inner).end();
    },
  });
  RESUMERS.set(journal, () => {
    if (state !== 'suspended') throw new Error('Journal is not suspended');
    state = 'active';
    onState?.('active');
    bump();
  });

  return journal;
}
