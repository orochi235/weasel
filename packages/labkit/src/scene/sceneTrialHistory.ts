import type { Journal, Op, Scene, SerializedSceneHistory } from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { TRIAL_EDIT_OP } from '../trial/trialEditOp';
import type { TrialHistorySource } from '../trial/trialHistory';
import { entryIdOf, restoringStamps, stampEdits, stampOf } from '../undo/historyStamps';
import { sceneArrivalsOf } from './sceneArrivals';

type AnyScene = Pick<Scene<unknown, string, unknown>, 'history' | 'subscribe'>;

/** The `editStamp`s kept for `scene`'s entries, one map per scene. */
export const editStampsOf = createPart((_scene: object) => new Map<number, number>());

/** The stamps kept for one journal's own entries, whose ids are numbered apart from its history's. */
const journalStampsOf = createPart((_journal: Journal) => new Map<number, number>());

/** Calls `each` with every journal open on `scene` as it opens, and the stop `each` returns as it closes. Returns the
 *  stop, which stops every journal still followed. */
export function followJournals(
  scene: AnyScene,
  each: (journal: Journal) => () => void,
): () => void {
  const journals = new Map<Journal, () => void>();
  // The scene notifies as a journal opens and closes.
  const follow = (): void => {
    const open = scene.history.openJournals();
    if (open.length === 0 && journals.size === 0) return;
    for (const [journal, stop] of journals) {
      if (open.includes(journal)) continue;
      stop();
      journals.delete(journal);
    }
    for (const journal of open) if (!journals.has(journal)) journals.set(journal, each(journal));
  };
  follow();
  const off = scene.subscribe(follow);
  return () => {
    off();
    for (const stop of journals.values()) stop();
    journals.clear();
  };
}

/** Stamps each entry `scene`, or a journal open on it, records or merges into, as `stampEdits` does. Returns the
 *  stop. */
export function stampSceneEdits(scene: AnyScene, stamps: Map<number, number>): () => void {
  const stops = [
    stampEdits(scene.history, stamps),
    followJournals(scene, (journal) => stampEdits(journal, journalStampsOf(journal))),
  ];
  return () => {
    for (const stop of stops) stop();
  };
}

type Rebuild = (name: string, args: unknown) => Op | null;

/** The one `TRIAL_EDIT_OP` handler registered on each scene, rebuilding through the latest restore's `rebuild`:
 *  the op table refuses a second, different handler for a kind. */
const trialEditKindOf = createPart((scene: Pick<Scene<unknown, string, unknown>, 'registerOp'>) => {
  const kind = { rebuild: null as Rebuild | null };
  scene.registerOp<unknown>(TRIAL_EDIT_OP, {
    apply: (args) => kind.rebuild?.(TRIAL_EDIT_OP, args)?.apply(null),
    revert: (args) => kind.rebuild?.(TRIAL_EDIT_OP, args)?.invert().apply(null),
  });
  return kind;
});

/** What `sceneTrialHistory` saves: the scene's history, and the stamps kept for its entries. */
interface SavedSceneHistory {
  history: SerializedSceneHistory;
  stamps: [number, number][];
}

/** A scene's history as a trial steps it, taking the trial's settings entries
 *  onto the scene's own stack so one undo order covers both. A `batch` is a
 *  scene batch, so a settings entry and the scene edits made with it are one
 *  entry. Each step is
 *  stamped from `stamps` (`stampSceneEdits`), else from the scene's own
 *  timestamp. While a journal is open on the scene, undo and redo step the
 *  journal, so the stamps are its entries' too. It saves and restores the scene's history with its stamps; the
 *  trial saves the scene itself, in its state, and a restore that arrives while that state waits to load
 *  (`sceneArrivalsOf`) waits with it. */
export function sceneTrialHistory<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  stamps: Map<number, number> = new Map(),
): TrialHistorySource {
  const arrivals = sceneArrivalsOf(scene);
  const stampOn = (side: 'undo' | 'redo'): number | undefined => {
    const journal = scene.history.activeJournal?.();
    return journal
      ? stampOf(journal, journalStampsOf(journal), side)
      : stampOf(scene.history, stamps, side);
  };
  const idOn = (side: 'undo' | 'redo'): number | undefined =>
    entryIdOf(scene.history.activeJournal?.() ?? scene.history, side);
  const clear = (): void => {
    arrivals.dropRestore();
    scene.history.clear();
    stamps.clear();
  };
  return {
    canUndo: () => scene.canUndo(),
    canRedo: () => scene.canRedo(),
    undo: () => scene.undo(),
    redo: () => scene.redo(),
    undoStamp: () => stampOn('undo'),
    redoStamp: () => stampOn('redo'),
    undoId: () => idOn('undo'),
    redoId: () => idOn('redo'),
    stack: () => scene.history.activeJournal?.() ?? scene.history,
    dropRedo: () => {
      // The scene's own redo comes back once a journal over it is canceled, and a suspended journal's once it
      // resumes, so every one goes.
      for (const journal of scene.history.openJournals()) journal.dropRedo();
      scene.history.dropRedo();
    },
    clear,
    subscribe: (listener) => scene.subscribe(listener),
    record: (op, label) => scene.history.recordEntry([op], label),
    batch: (label, write, options = {}) =>
      scene.batch(
        label,
        write,
        options.coalesceKey === undefined ? {} : { coalesceKey: options.coalesceKey },
      ),
    // While a scene waits to load, the trial's state is already that scene, and the history here is the old one's;
    // while a saved undo waits alone, the trial's record already holds it.
    serialize: (): unknown =>
      arrivals.waiting() || arrivals.restoreWaits()
        ? arrivals.waitingRestore()
        : ({
            history: scene.serializeHistory(),
            stamps: [...stamps],
          } satisfies SavedSceneHistory),
    restore: (data, rebuild) => {
      const saved = data as Partial<SavedSceneHistory> | null;
      if (!saved?.history) return;
      // The scene rebuilds an entry the trial recorded through a kind registered on it, which hands
      // undo and redo the same args.
      trialEditKindOf(scene).rebuild = rebuild;
      // Saved by an earlier session, it may name an op this one no longer registers: that entry steps nothing.
      const history = saved.history;
      arrivals.restore({
        data,
        run: () =>
          restoringStamps(stamps, saved.stamps, history, () =>
            scene.restoreHistory(history, { recovery: 'best-effort' }),
          ),
        clear,
      });
    },
  };
}
