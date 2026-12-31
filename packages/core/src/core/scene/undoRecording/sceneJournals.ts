/**
 * The journals opened on `scene.history`: each wrapped so its applies and
 * undos re-enter scene mutation the way the facade's do, and tracked while
 * open, so the scene's edits go to the innermost.
 */
import {
  _journalUnclosedInternal, _ownJournalInternal as engineJournal, _standingForInternal, type BeginJournalOptions, type Journal,
} from '@weasel-js/history';
import { createEmitter } from '@weasel-js/registry';
import type { SceneHistoryEnv } from '../undo/historyFacade';

/** Note that `handle` stands in for `journal`, a scene's over the engine's own or an editing session's over its
 *  scene's, and answer `handle`. The history keeps the one map for every scene and session, so any of them resumes
 *  what another gave out, and `commitJournalsWithin` finds a handle's journals. */
export function standingFor(handle: Journal, journal: Journal): Journal {
  return _standingForInternal(handle, journal);
}

interface OpenJournals {
  /** Track `raw` as opened inside `parent`, the wrapper it was opened from. */
  wrap(raw: Journal, parent?: Journal): Journal;
  close(wrapped: Journal): void;
  changed(): void;
  /** Run `fn`, a step of the scene's own that moves a journal's lifecycle and notifies once itself: the watchers
   *  stay quiet while it runs. */
  driving<T>(fn: () => T): T;
}

type Lifecycle = 'active' | 'suspended' | 'closed';

/** Where `raw` stands: open and taking edits, open and suspended, or committed or cancelled. */
function lifecycleOf(raw: Journal): Lifecycle {
  return raw.isActive() ? 'active' : _journalUnclosedInternal(raw) ? 'suspended' : 'closed';
}

/** A journal drives adapter mutation itself, so its applies and undos
 *  re-enter scene mutation methods the way the facade's do. */
function wrapJournal(raw: Journal, env: SceneHistoryEnv, open: OpenJournals): Journal {
  const { replay, notify } = env;
  /** Whether edits go here now, and so the entry of an open `batch` does. */
  const isTarget = (): boolean => {
    const active = env.activeJournal();
    return active !== null && engineJournal(active) === raw;
  };
  const wrapped: Journal = {
    targetId: raw.targetId,
    forkedAtEntryId: raw.forkedAtEntryId,
    applyOps(ops, label) {
      env.refuseUntracked('journal.applyOps');
      env.labeled(label, () => env.runArrivalEdit(ops, (all) => {
        if (!env.joinApplying(all, isTarget())) env.applying(() => raw.applyOps(all.map(env.causing), label));
        notify();
      }));
    },
    recordEntry(ops, label, options) {
      env.refuseUntracked('journal.recordEntry');
      if (!env.joinApplied(ops, isTarget())) env.stackChange(() => raw.recordEntry(ops, label, options));
      notify();
    },
    undo() {
      env.refuseInBatch('journal.undo');
      replay('undo', () => raw.undo());
      notify();
    },
    redo() {
      env.refuseInBatch('journal.redo');
      replay('redo', () => raw.redo());
      notify();
    },
    dropRedo() {
      env.refuseInBatch('journal.dropRedo');
      env.stackChange(() => raw.dropRedo());
      notify();
    },
    canUndo: () => raw.canUndo(),
    canRedo: () => raw.canRedo(),
    entries: () => raw.entries(),
    seal: () => raw.seal(),
    observe: (listener) => env.deliver(listener, (heard) => raw.observe(heard)),
    beginJournal(opts) {
      env.refuseInBatch('journal.beginJournal');
      const begun = env.stackChange(() => {
        const child = open.driving(() => open.wrap(raw.beginJournal(opts), wrapped));
        open.changed();
        return child;
      });
      notify();
      return begun;
    },
    resumeJournal(journal) {
      env.refuseInBatch('journal.resumeJournal');
      env.stackChange(() => {
        open.driving(() => raw.resumeJournal(engineJournal(journal)));
        open.changed();
      });
      notify();
    },
    ...(raw.observeJournal && {
      observeJournal: (listener: () => void) => env.deliver(listener, (heard) => raw.observeJournal!(heard)),
    }),
    getVersion: () => raw.getVersion(),
    subscribe: (listener) => env.deliver(listener, (heard) => raw.subscribe(heard)),
    commit(label) {
      // Flushes the session's net ops to the parent stack — no apply, but
      // the parent's undo depth changes and listeners read that.
      env.refuseInBatch('journal.commit');
      env.stackChange(() => {
        open.driving(() => raw.commit(label));
        open.close(wrapped);
        open.changed();
      });
      notify();
    },
    cancel() {
      env.refuseInBatch('journal.cancel');
      open.driving(() => replay('undo', () => raw.cancel()));
      open.close(wrapped);
      open.changed();
      notify();
    },
    // Opening, suspending and resuming move what the scene's `canUndo` answers from, so each notifies.
    suspend() {
      env.refuseInBatch('journal.suspend');
      env.stackChange(() => {
        open.driving(() => raw.suspend());
        open.changed();
      });
      notify();
    },
    isActive: () => raw.isActive(),
  };
  return wrapped;
}

export interface SceneJournals {
  /** Open a journal inside the one edits go to now, else on the engine: an
   *  edit session started during a mode's lands in the mode's as one entry. */
  begin(opts: BeginJournalOptions): Journal;
  resume(journal: Journal): void;
  observeJournal(listener: () => void): () => void;
  /** The innermost active journal opened here, or null. */
  innermost(): Journal | null;
  /** Every journal opened here not yet closed, suspended ones included, outermost first. */
  opened(): readonly Journal[];
  /** `opened`, and the journal edits go to now when it was not opened here. */
  unclosed(): readonly Journal[];
  /** The journal edits go to now as the engine holds it, unwrapped when it was opened here; or null. */
  target(): Journal | null;
  /** Start tracking the journal edits go to now, when the accessor answers one not opened here. */
  adopt(): void;
  active(): Journal | null;
}

export function createSceneJournals(env: SceneHistoryEnv): SceneJournals {
  /** Every journal tracked and not yet closed, outermost first: those opened here, by their wrappers, and those the
   *  active-journal accessor answered, by their scene wrappers. */
  const opened: Journal[] = [];
  const journalChanged = createEmitter();
  /** The accessor's journals among `opened`, which edits reach through the accessor and not ahead of it. */
  const adopted = new WeakSet<Journal>();
  const parents = new WeakMap<Journal, Journal>();
  const within = (j: Journal, ancestor: Journal): boolean => {
    for (let p: Journal | undefined = j; p; p = parents.get(p)) if (p === ancestor) return true;
    return false;
  };
  const unwatch = new WeakMap<Journal, () => void>();
  /** How deep the scene's own lifecycle steps are running, each notifying once itself. */
  let driving = 0;

  /** Track `tracked`, whose engine journal is `raw`: forgotten once `raw` closes, however it closes, and the scene's
   *  subscribers told when its lifecycle moves by any step but the scene's own. */
  function watch(tracked: Journal, raw: Journal): void {
    opened.push(tracked);
    let was = lifecycleOf(raw);
    unwatch.set(tracked, raw.subscribe(() => {
      const now = lifecycleOf(raw);
      if (now === was) return;
      was = now;
      if (now === 'closed') open.close(tracked);
      if (driving === 0) {
        journalChanged.emit();
        env.notify();
      }
    }));
  }

  /** Adopt the journal the accessor answers, when it is not one opened here: the scene tracks every journal edits
   *  went to until it closes, suspended ones included. */
  function adopt(): Journal | null {
    const active = env.activeJournal();
    if (active === null) return null;
    const raw = engineJournal(active);
    const tracked = opened.find((j) => engineJournal(j) === raw);
    if (tracked) return tracked;
    const wrapped = open.wrap(raw);
    adopted.add(wrapped);
    journalChanged.emit();
    return wrapped;
  }

  const open: OpenJournals = {
    changed: journalChanged.emit,
    wrap(raw, parent) {
      const wrapped = standingFor(wrapJournal(raw, env, open), raw);
      if (parent) parents.set(wrapped, parent);
      watch(wrapped, raw);
      return wrapped;
    },
    // A journal opened inside one that closed is closed with it, or can never write again.
    close(closing) {
      for (let i = opened.length - 1; i >= 0; i--) {
        const j = opened[i]!;
        if (!within(j, closing)) continue;
        opened.splice(i, 1);
        unwatch.get(j)?.();
        unwatch.delete(j);
      }
    },
    driving(fn) {
      driving++;
      try {
        return fn();
      } finally {
        driving--;
      }
    },
  };
  return {
    observeJournal: (listener) => env.deliver(listener, journalChanged.subscribe),
    begin(opts) {
      env.refuseInBatch('history.beginJournal');
      const parent = adopt();
      const begun = open.driving(() => open.wrap(parent ? engineJournal(parent).beginJournal(opts) : env.engine.beginJournal(opts), parent ?? undefined));
      journalChanged.emit();
      env.notify();
      return begun;
    },
    resume(journal) {
      env.refuseInBatch('history.resumeJournal');
      const raw = engineJournal(journal);
      // Through the journal it was opened inside, which may belong to another history than the engine.
      const parent = parents.get(opened.find((j) => engineJournal(j) === raw) ?? raw);
      open.driving(() => {
        if (parent) engineJournal(parent).resumeJournal(raw);
        else env.engine.resumeJournal(raw);
      });
      journalChanged.emit();
      env.notify();
    },
    innermost() {
      for (let i = opened.length - 1; i >= 0; i--) {
        const j = opened[i]!;
        if (!adopted.has(j) && j.isActive()) return j;
      }
      return null;
    },
    opened: () => opened.filter((j) => !adopted.has(j)),
    unclosed() {
      adopt();
      return [...opened];
    },
    adopt,
    active: adopt,
    target() {
      adopt();
      const j = env.activeJournal();
      return j === null ? null : engineJournal(j);
    },
  };
}
