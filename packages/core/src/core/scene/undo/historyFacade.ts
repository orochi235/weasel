/**
 * `scene.history`: the `History` the kit's `undo`/`redo` actions resolve
 * their `history` dep to, and the handle a mode machine opens journals
 * against.
 *
 * Handing out the engine directly would let an action-driven undo replay ops
 * with scene-side recording still armed and without bumping the scene's
 * version, so every member that mutates routes through the scene's own
 * wrappers and one `notify()`; reads forward to the engine.
 */
import { _heldOpsInternal, HistoryRestoreError, type History, type Journal, type RecordEntryOptions } from '@weasel-js/history';
import type { Op } from 'core/ops/types';
import { dwarn } from 'debug/flag';
import { rebuildingAdapterOps } from '../ops/boundOps';
import { SCENE_HISTORY_FORM, type SerializedSceneHistory } from './historyForm';
import { idsNamedBy, idsNotedBy } from './historyIds';
import { createSceneJournals } from '../undoRecording/sceneJournals';
import type { Scene, SceneHistory } from '../types';

/** What the facade needs from the scene it fronts. */
export interface SceneHistoryEnv {
  /** The scene's own undo/redo engine. */
  engine: History;
  /** Run a step that applies ops through an engine: all-or-nothing, with
   *  scene-side recording suppressed. */
  applying(step: () => void): void;
  stackChange<T>(step: () => T): T;
  /** An op as the engine applies it: its entry records the kit ops it
   *  caused. */
  causing(op: Op): Op;
  /** Run a step that replays recorded ops: an undo, a redo, a cancel. */
  replay(direction: 'undo' | 'redo', step: () => void): void;
  /** Run the engine's restore, which hands each rebuilt op what was saved of it. */
  restoring<T>(restore: () => T): T;
  notify(): void;
  refuseUntracked(verb: string): void;
  /** Throw, naming `verb`, while a `scene.batch` is collecting its entry: for a step that moves a stack or a
   *  journal's lifecycle beneath it. */
  refuseInBatch(verb: string): void;
  /** Apply ops as part of the open `batch`'s entry, where a throw takes them back with it; false, applying none, outside one. */
  joinApplying(ops: Op[], onTarget?: boolean): boolean;
  /** Put already-applied ops in the open `batch`'s entry; false, taking none, outside one. */
  joinApplied(ops: readonly Op[], onTarget?: boolean): boolean;
  /** Run an op-driven edit with its arrivals settled into the same batch. */
  runArrivalEdit(ops: Op[], run: (ops: Op[]) => void): void;
  /** Run an edit applying ops, labeled `label` for the pose writes it reports. */
  labeled<T>(label: string, fn: () => T): T;
  /** The journal every edit writes to now, or null. Undo and redo step it
   *  instead of the engine, so they take back the edits that went there. */
  activeJournal(): Journal | null;
  /** `scene.batch`. */
  batch: SceneHistory['batch'];
  /** Subscribe `listener` through `subscribe`, holding each notice back while an engine bracket is open and handing
   *  it over once it closes; answers the unsubscribe. */
  deliver<A extends unknown[]>(listener: (...args: A) => void, subscribe: (heard: (...args: A) => void) => () => void): () => void;
}

/** The scene's own spellings of its history, which answer what a caller
 *  outside the engine's vocabulary asks: whether a step moved anything. */
export type SceneHistoryMethods = Pick<
  Scene<unknown, string, unknown>,
  | 'undo' | 'redo' | 'canUndo' | 'canRedo' | 'historyEntries' | 'historyIndex'
  | 'jumpToHistoryIndex' | 'serializeHistory' | 'restoreHistory'
>;

/** Apply `ops` as one entry on `journal`, else the engine, or as part of the open `batch`'s. `one` carries the label
 *  `history.apply` was called with, which the engine reads an op's own label in place of. */
function applyEdit(
  env: SceneHistoryEnv, journal: Journal | null, ops: Op[], label: string, one?: { given: string | undefined },
): void {
  env.labeled(label, () => env.runArrivalEdit(ops, (all) => {
    if (!env.joinApplying(all)) {
      env.applying(() => {
        if (journal) journal.applyOps(all.map(env.causing), label);
        else if (one && all.length === 1) env.engine.apply(env.causing(all[0]!), one.given);
        else env.engine.applyOps(all.map(env.causing), label);
      });
    }
    env.notify();
  }));
}

/** `n` when it is a depth `History.goto` takes, which `jumpToHistoryIndex` would clamp or refuse quietly instead. */
function strictDepth(n: number, engine: Pick<History, 'undoDepth' | 'redoDepth'>, journalOpen: boolean): number {
  const total = engine.undoDepth() + engine.redoDepth();
  if (!Number.isInteger(n) || n < 0 || n > total) throw new RangeError(`goto: depth ${n} is not a whole number from 0 to ${total}`);
  if (journalOpen) throw new Error('goto: a journal is open — commit, cancel, or suspend it first');
  return n;
}

export interface SceneHistoryParts {
  history: SceneHistory;
  methods: SceneHistoryMethods;
  /** The innermost active journal opened through `history`, or null. */
  openJournal(): Journal | null;
  /** The journal edits go to now as the engine holds it, or null. */
  targetJournal(): Journal | null;
  /** Whether a restored history adds or removes node `id`, so a minted id must pass over it. */
  namesNode(id: string): boolean;
  /** Empty the engine's stacks, and forget the ids a restored history named. */
  clear(): void;
  /** Start tracking the journal edits go to now, when the accessor answers one not opened through `history`. */
  adoptJournal(): void;
}

/** The ids of the nodes, or the layers, that ops still held on any stack or in the pending scene batch are of. */
export function heldIds(engine: History, pending: readonly Op[], of: 'node' | 'layer'): ReadonlySet<string> {
  return new Set([...idsNotedBy(_heldOpsInternal(engine, true), of), ...idsNotedBy(pending, of)]);
}

/** The ids the last restored history named, live or gone: the only ones a restarted generator can offer again. */
function createRestoredIds(engine: History) {
  let named = new Set<string>();
  return {
    read(): void { named = new Set(idsNamedBy(_heldOpsInternal(engine))); },
    forget(): void { named = new Set(); },
    /** Asked of the entries held now, so an id is free to mint again once none can bring it back, however they went. */
    held(id: string): boolean {
      if (named.has(id)) for (const held of idsNamedBy(_heldOpsInternal(engine))) if (held === id) return true;
      return false;
    },
  };
}

export function createSceneHistory(env: SceneHistoryEnv): SceneHistoryParts {
  const { engine, replay, notify, refuseUntracked, refuseInBatch } = env;

  const journals = createSceneJournals(env);
  const restored = createRestoredIds(engine);
  const clear = (): void => env.stackChange(() => { engine.clear(); restored.forget(); });
  /** A stack change that notifies only when it changed something. Refused while a batch collects, as every stack
   *  change is: a throw out of the batch cannot put the stack back. */
  const dropping = <A extends unknown[]>(verb: string, change: (...args: A) => void) => (...args: A): void => {
    refuseInBatch(verb);
    const before = engine.getVersion();
    env.stackChange(() => change(...args));
    if (engine.getVersion() !== before) notify();
  };

  function step(direction: 'undo' | 'redo', can: () => boolean, run: () => void): boolean {
    if (!can()) return false;
    replay(direction, run);
    notify();
    return true;
  }

  /** A stack change the scene's subscribers hear about. */
  const stackOnly = <A extends unknown[]>(change: (...args: A) => void) => (...args: A): void => {
    env.stackChange(() => change(...args));
    notify();
  };

  /** What undo and redo step: the open journal, else the engine. */
  const stack = (): Pick<History, 'canUndo' | 'canRedo' | 'undo' | 'redo'> => env.activeJournal() ?? engine;

  const methods: SceneHistoryMethods = {
    // Through the raw journal, so one installed by the accessor replays and notifies as the engine's steps do.
    undo() {
      refuseInBatch('undo');
      const s = journals.target() ?? engine;
      return step('undo', () => s.canUndo(), () => s.undo());
    },
    redo() {
      refuseInBatch('redo');
      const s = journals.target() ?? engine;
      return step('redo', () => s.canRedo(), () => s.redo());
    },
    canUndo: () => stack().canUndo(),
    canRedo: () => stack().canRedo(),
    historyEntries() {
      const { undo, redo } = engine.entries();
      // entries().redo is already chronological: the next redo comes first.
      return [...undo, ...redo].map((e) => ({ id: String(e.id), label: e.label }));
    },
    historyIndex: () => engine.undoDepth(),
    jumpToHistoryIndex(index) {
      refuseInBatch('jumpToHistoryIndex');
      if (Number.isNaN(index) || (Number.isFinite(index) && !Number.isInteger(index))) return false;
      // The journal's edits are applied over this stack's top, so stepping under them would rewrite what they edit.
      if (env.activeJournal()) return dwarn('scene', 'jumpToHistoryIndex: refused while a journal is open'), false;
      const total = engine.undoDepth() + engine.redoDepth();
      const target = Math.max(0, Math.min(total, index));
      return step(target < engine.undoDepth() ? 'undo' : 'redo', () => target !== engine.undoDepth(), () => engine.goto(target));
    },
    serializeHistory: (options) => ({ ...engine.serialize(options), form: SCENE_HISTORY_FORM }),
    restoreHistory(snapshot, options = {}) {
      refuseInBatch('restoreHistory');
      if ((snapshot as Partial<SerializedSceneHistory>).form !== SCENE_HISTORY_FORM) {
        const report = { restored: false, unresolved: [] };
        const message = `Scene.restoreHistory: the snapshot is not in recorded form ${SCENE_HISTORY_FORM}`;
        if ((options.recovery ?? 'strict') === 'strict') throw new HistoryRestoreError(report, message);
        dwarn('scene', `${message} — dropped`);
        return report;
      }
      // Only the stacks are rebuilt: no op applies.
      const { rebuildOp } = options;
      const given = rebuildOp ? { ...options, rebuildOp: rebuildingAdapterOps(rebuildOp) } : options;
      const report = env.restoring(() => {
        const result = engine.restore(snapshot, given);
        if (result.restored) restored.read();
        return result;
      });
      if (report.restored) notify();
      return report;
    },
  };

  const history: SceneHistory = {
    // Mutating: applied ops re-enter the scene's own mutation methods.
    apply(op, label) {
      refuseUntracked('history.apply');
      applyEdit(env, journals.target(), [op], label ?? op.label ?? '', { given: label });
    },
    applyOps(ops, label) {
      refuseUntracked('history.applyOps');
      applyEdit(env, journals.target(), ops, label);
    },
    undo: () => { methods.undo(); },
    redo: () => { methods.redo(); },
    goto: (n) => { refuseInBatch('history.goto'); methods.jumpToHistoryIndex(strictDepth(n, engine, env.activeJournal() !== null)); },
    // Stack-only: nothing applies, but what `canUndo()` answers changes.
    clear: stackOnly(() => { refuseInBatch('history.clear'); clear(); }),
    recordEntry: stackOnly((ops: Op[], label: string, opts?: RecordEntryOptions) => {
      refuseUntracked('history.recordEntry');
      if (!env.joinApplied(ops)) (journals.target() ?? engine).recordEntry(ops, label, opts);
    }),
    prune: dropping<[number]>('history.prune', (t) => engine.prune(t)),
    switchBranch: dropping<[number]>('history.switchBranch', (id) => engine.switchBranch(id)),
    dropBranch: dropping<[number]>('history.dropBranch', (id) => engine.dropBranch?.(id)),
    ...(engine.deferBranchLimit ? {
      deferBranchLimit: () => {
        const release = engine.deferBranchLimit!();
        return () => {
          const before = engine.getVersion();
          release();
          if (engine.getVersion() !== before) notify();
        };
      },
    } : {}),
    dropRedo: dropping('history.dropRedo', () => engine.dropRedo()),
    restore: methods.restoreHistory,
    // Reads forward to the engine, `version` included: it counts history
    // operations, where the scene's counts every mutation.
    canUndo: methods.canUndo,
    canRedo: methods.canRedo,
    undoDepth: () => engine.undoDepth(),
    redoDepth: () => engine.redoDepth(),
    entries: () => engine.entries(),
    ...(engine.heldEntryIds ? { heldEntryIds: engine.heldEntryIds } : {}),
    timestampAt: (i) => engine.timestampAt(i),
    depthAt: (t) => engine.depthAt(t),
    branches: () => engine.branches(),
    getVersion: () => engine.getVersion(),
    // Heard once the step that caused them has closed: a write a listener makes is an ordinary edit.
    subscribe: (listener) => env.deliver(listener, (heard) => engine.subscribe(heard)),
    observe: (listener) => env.deliver(listener, (heard) => engine.observe(heard)),
    serialize: methods.serializeHistory,
    allForwardOps: () => engine.allForwardOps(),
    seal: () => { engine.seal(); journals.target()?.seal(); },
    nextEntryId: () => engine.nextEntryId(),
    batch: env.batch,
    beginJournal: journals.begin,
    observeJournal: journals.observeJournal,
    beginSession() {
      refuseInBatch('history.beginSession');
      if (env.activeJournal()) throw new Error('beginSession: a journal is open — commit, cancel, or suspend it first');
      const raw = engine.beginSession();
      // Its discard replays recorded ops, as an undo does, and the scene's subscribers hear of it once.
      return {
        discard() {
          if (!raw.isOpen()) return;
          refuseInBatch('session.discard');
          replay('undo', () => raw.discard());
          notify();
        },
        end: () => raw.end(),
        isOpen: () => raw.isOpen(),
        holdsEdits: () => raw.holdsEdits(),
      };
    },
    resumeJournal: journals.resume,
    activeJournal: journals.active,
    openJournals: journals.unclosed,
  };
  return { history, methods, openJournal: journals.innermost, targetJournal: journals.target,
    namesNode: restored.held, clear, adoptJournal: journals.adopt };
}
