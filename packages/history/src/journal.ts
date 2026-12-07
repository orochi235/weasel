import { createEmitter } from '@weasel-js/registry';
import type { Op } from './op';
import { _journalAccessInternal, createHistory, type CreateHistoryOptions, type History, type HistoryEntry, type HistoryStep, type RecordEntryOptions } from './history';

const RESUMERS = new WeakMap<Journal, () => void>();
/** A journal opened inside another, to the one it was opened in. */
const ENCLOSING = new WeakMap<Journal, Journal>();

/** Throw when a journal other than `except` is active on a history. Not part of the public API. */
export function _refuseWhileActiveInternal(active: Journal | null, except?: Journal): void {
  if (active !== null && active !== except && active.isActive()) {
    throw new Error('A journal is already active — commit, cancel, or suspend it first');
  }
}

/** What each journal is made of: the history it was opened on, the one holding its own entries, a
 *  subscription hearing every edit made in it or in a journal opened inside it, and one hearing it close. */
const PARTS = new WeakMap<Journal, {
  owner: History; inner: History; edits: (listener: () => void) => () => void; closed: (listener: () => void) => () => void;
}>();

/** Hear `inner`'s steps and the edits made in the journals opened in it, which `inside` subscribes to. */
function editsOf(inner: History, inside: (listener: () => void) => () => void) {
  return (listener: () => void) => {
    const offOwn = inner.observe(listener), offInside = inside(listener);
    return () => { offOwn(); offInside(); };
  };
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
 * coalescing run, does not.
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
  /** As `History.dropRedo`, for the journal's own entries: the redo stack's entries are evicted. */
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
  /** Counter bumped on every change a reader of this journal could see: an
   *  apply, undo, redo or coalesce inside it, and every lifecycle transition
   *  (`isActive` changes). Pairs with `subscribe` for `useSyncExternalStore`. */
  getVersion(): number;
  /** Fires whenever `getVersion` bumps. Returns an unsubscribe fn. */
  subscribe(listener: () => void): () => void;

  // Lifecycle
  /** Flushes the journal to its parent as one entry labeled `label`, or the label it was opened with. A
   *  session made only of entries recorded under one `coalesceKey` instead folds into the parent's top entry
   *  when that one carries the key and its run is still open, keeping that entry's label. Throws while a
   *  journal opened inside this one is still active or suspended. */
  commit(label?: string): void;
  /** Cancels every journal still open inside this one, suspended ones included, the one that
   *  edited last first, each after undoing this journal's own edits made since. */
  cancel(): void;
  /** Throws while a journal opened inside this one is active. */
  suspend(): void;
  isActive(): boolean;
}

/** The journals opened inside one, each dropped as it closes. `depth` reads the enclosing
 *  journal's undo depth, noted at each child's latest edit, its own journals' edits included;
 *  `steps` hears the enclosing journal's own steps. */
export function createChildren(depth: () => number = () => 0, steps?: History['observe']) {
  const children: Journal[] = [];
  const edited = createEmitter();
  /** When each child last changed the adapter, counted in opens and edits, and the depth to return to before
   *  cancelling it: the depth then, lowered below each entry the enclosing journal has pushed or changed since. */
  const lastEdit = new Map<Journal, { at: number; depth: number }>();
  let edits = 0;
  const touched = (child: Journal) => lastEdit.set(child, { at: ++edits, depth: depth() });
  steps?.((step) => {
    if (step.kind !== 'push' && step.kind !== 'coalesce') return;
    const below = depth() - 1;
    for (const noted of lastEdit.values()) noted.depth = Math.min(noted.depth, below);
  });
  const openChildren = (): Journal[] => children.slice();
  return {
    adopt(child: Journal): void {
      children.push(child);
      touched(child);
      const unobserve = (PARTS.get(child)?.edits ?? child.observe)(() => {
        touched(child);
        edited.emit();
      });
      const onClosed = PARTS.get(child)?.closed ?? ((l: () => void) => child.subscribe(() => { if (!RESUMERS.has(child)) l(); }));
      const unclosed = onClosed(() => {
        unobserve();
        unclosed();
        children.splice(children.indexOf(child), 1);
        lastEdit.delete(child);
      });
    },
    openChildren,
    /** Hear each edit made in a child, or in a journal opened inside one. */
    edits: edited.subscribe,
    /** The open ones, latest edit first, each with the enclosing journal's depth at that edit. Edits
     *  interleaved between suspended siblings cannot be unwound exactly in any order. */
    latestFirst: (): { child: Journal; depth: number }[] => openChildren()
      .map((child) => ({ child, ...lastEdit.get(child)! }))
      .sort((x, y) => y.at - x.at),
  };
}

/** Cancel each journal open inside one whose own entries `inner` holds, after returning `inner` to the depth
 *  noted for it. */
function cancelInside(inner: History, open: { child: Journal; depth: number }[]): void {
  for (const { child, depth } of open) {
    _journalAccessInternal(inner).returnTo(depth);
    if (!child.isActive()) RESUMERS.get(child)!();
    child.cancel();
  }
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
  const inner = createHistory(adapter, {
    ...inherited,
    ...(opts.coalesceWindowMs !== undefined ? { coalesceWindowMs: opts.coalesceWindowMs } : {}),
  });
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
  const targetId = opts.targetId;
  const { adopt, openChildren, latestFirst, edits } = createChildren(() => inner.undoDepth(), inner.observe);

  const closed = createEmitter();
  const close = () => { state = 'closed'; RESUMERS.delete(journal); closed.emit(); onState?.('closed'); };
  const journal: Journal = {
    targetId,
    forkedAtEntryId,

    applyOps(ops: Op[], label: string): void {
      if (state !== 'active') throw new Error('Journal is not active');
      inner.applyOps(ops, label);
    },
    recordEntry(ops: Op[], label: string, options?: RecordEntryOptions): void {
      if (state === 'active') inner.recordEntry(ops, label, options);
      else throw new Error('Journal is not active');
    },
    undo(): void {
      if (state !== 'active') throw new Error('Journal is not active');
      inner.undo();
    },
    redo(): void {
      if (state !== 'active') throw new Error('Journal is not active');
      inner.redo();
    },
    dropRedo(): void {
      if (state !== 'active') throw new Error('Journal is not active');
      inner.dropRedo();
    },
    canUndo(): boolean {
      return inner.canUndo();
    },
    canRedo(): boolean {
      return inner.canRedo();
    },
    entries() {
      return inner.entries();
    },
    seal(): void {
      inner.seal();
    },
    observe: (listener) => inner.observe(listener),
    beginJournal(nested: BeginJournalOptions): Journal {
      if (state !== 'active') throw new Error('Journal is not active');
      const child = inner.beginJournal(nested);
      ENCLOSING.set(child, journal);
      adopt(child);
      return child;
    },
    getVersion: () => version,
    subscribe: changed.subscribe,
    commit(label: string = opts.label): void {
      if (state !== 'active') throw new Error('Journal is not active');
      // Its ops are applied but recorded nowhere this commit reads.
      if (openChildren().length > 0) throw new Error('A journal inside this one is still active or suspended — commit or cancel it first');
      // Coalescing splits an entry in two: the forward half is the latest
      // push, the base half the first, and undo inverts the base.
      // A session made only of one keyed run carries its key, so it continues that run on the parent.
      const { forwardOps, baseOps, coalesceKey } = _journalAccessInternal(inner).appliedOps();
      // Closed first: the parent's listeners hear the push and may edit the parent in turn.
      close();
      _journalAccessInternal(parent).record(forwardOps, baseOps, label, { selectionBefore, coalesceKey });
      bump();
    },
    cancel(): void {
      if (state !== 'active') throw new Error('Journal is not active');
      cancelInside(inner, latestFirst());
      inner.goto(0);
      close();
      bump();
    },
    suspend(): void {
      if (state !== 'active') throw new Error('Journal is not active');
      // It would go on writing to the adapter while the history counts no journal open.
      if (openChildren().some((c) => c.isActive())) throw new Error('A journal inside this one is still active — commit, cancel, or suspend it first');
      inner.seal();
      state = 'suspended';
      onState?.('suspended');
      bump();
    },
    isActive(): boolean {
      return state === 'active';
    },
  };

  PARTS.set(journal, { owner: parent, inner, edits: editsOf(inner, edits), closed: closed.subscribe });
  RESUMERS.set(journal, () => {
    if (state !== 'suspended') throw new Error('Journal is not suspended');
    state = 'active';
    onState?.('active');
    bump();
  });

  return journal;
}
