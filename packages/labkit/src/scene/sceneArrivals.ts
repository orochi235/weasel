import type { Scene, SerializedScene } from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { loadingOwnUndo, restoringOwnUndo } from '../state/ownUndo';
import { sceneResetsOf } from './sceneResets';

/** A state loaded from outside the scene; `reset` when it returns the scene to how the trial opened. */
interface Arrival<TData, TLayer extends string, TPose> {
  stored: SerializedScene<TData, TLayer, TPose> | null;
  reset: boolean;
  /** Builds the scene a fresh trial opens on. */
  create: () => Scene<TData, TLayer, TPose>;
}

/** An undo history saved beside a scene. */
interface SavedRestore {
  /** What was saved, as `serialize` wrote it. */
  data: unknown;
  /** Puts it back on the scene. */
  run: () => void;
  /** Empties the scene's history, for a `run` that fails partway. */
  clear: () => void;
}

/**
 * The gate states from outside pass on their way into one scene, each with the undo saved beside it. One arriving
 * while a journal is open, or suspended, waits for every journal to close, since the scene refuses to load until then
 * and a commit meanwhile would write the scene it replaces. The latest arrival wins.
 *
 * An undo arriving alone, over the scene already here, waits for every journal to close too, since the history refuses
 * a restore under an active journal and would swap its stacks beneath a suspended one's edits. No scene is replacing
 * this one, so it is not `waiting`. It runs once they close only if nothing was recorded on the scene's history
 * meanwhile (a cancel): a commit, or an edit over a suspended journal, drops it there and then, since it no longer
 * describes the document, and the local history, which does, stays.
 */
export interface SceneArrivals<TData, TLayer extends string, TPose> {
  arrive(arrival: Arrival<TData, TLayer, TPose>): void;
  /** Whether an arrival has yet to load. */
  waiting(): boolean;
  /** Run `restore` now, right after the waiting arrival loads, or once every journal closes. */
  restore(restore: SavedRestore): void;
  /** Whether an undo waits, with an arrival or alone. */
  restoreWaits(): boolean;
  /** What the undo waiting, with the arrival or alone, was saved as; undefined with none. */
  waitingRestore(): unknown;
  dropRestore(): void;
  /** Load what waits once it can. Returns the stop, after which it waits unloaded. */
  connect(): () => void;
}

function createSceneArrivals<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): SceneArrivals<TData, TLayer, TPose> {
  let pending: { arrival: Arrival<TData, TLayer, TPose>; undo: SavedRestore | null } | null = null;
  // An undo waiting alone for the journals to close, with the stop of what drops it.
  let held: { undo: SavedRestore; stop: () => void } | null = null;
  const release = (): void => {
    held?.stop();
    held = null;
  };
  let connected = false;
  let queued = false;
  let unwait: (() => void) | null = null;

  const stopWaiting = (): void => {
    unwait?.();
    unwait = null;
  };
  // A journal notifies while still closing, before the scene lets it go.
  const wake = (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      settle();
    });
  };
  const settle = (): void => {
    stopWaiting();
    if (!(pending && connected) && !held) return;
    const open = scene.history.openJournals();
    if (open.length > 0) {
      // One the scene's accessor answers closes without the scene notifying.
      const stops = [scene.subscribe(wake), ...open.map((journal) => journal.subscribe(wake))];
      unwait = () => {
        for (const stop of stops) stop();
      };
      return;
    }
    if (!pending) {
      const alone = held;
      release();
      if (alone) restoringOwnUndo(() => runSaved(alone.undo));
      return;
    }
    const mine = pending;
    try {
      loadPending(mine);
    } finally {
      if (pending === mine) pending = null;
    }
    // Once the scene has loaded and nothing waits: what a listener edits then is an edit of the loaded scene, which
    // `useTrialScene` saves, and a step its history tells the trial of.
    if (mine.arrival.reset) sceneResetsOf(scene).emit();
  };
  const loadPending = ({ arrival, undo }: NonNullable<typeof pending>): void => {
    if (!undo) {
      loadingOwnUndo(() => load(scene, arrival));
      return;
    }
    // Both are already saved.
    restoringOwnUndo(() => {
      load(scene, arrival);
      runSaved(undo);
    });
  };

  return {
    arrive(arrival) {
      // The undo waiting alone was saved beside the state this one replaces.
      release();
      pending = { arrival, undo: null };
      settle();
    },
    waiting: () => pending !== null,
    restore(restore) {
      if (pending) {
        pending.undo = restore;
        return;
      }
      release();
      if (scene.history.openJournals().length === 0) {
        restore.run();
        return;
      }
      const mine = { undo: restore, stop: () => {} };
      // A journal's own steps are its own; what lands here is a commit, or an edit over a suspended one, after which
      // the saved undo no longer describes the document and is dropped.
      mine.stop = scene.history.observe(() => {
        if (held !== mine) return;
        release();
        stopWaiting();
      });
      held = mine;
      settle();
    },
    restoreWaits: () => (pending ? pending.undo !== null : held !== null),
    waitingRestore: () => (pending ? pending.undo?.data : held?.undo.data),
    dropRestore() {
      if (pending) pending.undo = null;
      release();
    },
    connect() {
      connected = true;
      settle();
      return () => {
        connected = false;
        stopWaiting();
      };
    },
  };
}

const arrivalsOf = createPart(createSceneArrivals<unknown, string, unknown>);

/** `scene`'s one {@link SceneArrivals}. */
export function sceneArrivalsOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): SceneArrivals<TData, TLayer, TPose> {
  return arrivalsOf(scene as never) as never;
}

/** Run `undo`, emptying the scene's history where it fails partway. */
function runSaved(undo: SavedRestore): void {
  try {
    undo.run();
  } catch (error) {
    console.warn("[labkit] a scene's saved undo could not be restored; leaving it out", error);
    undo.clear();
  }
}

function load<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  { stored, reset, create }: Arrival<TData, TLayer, TPose>,
): void {
  const fresh = stored ? null : create();
  scene.loadState(stored ?? (fresh as Scene<TData, TLayer, TPose>).toJSON());
  // The JSON carries no selection, so a Reset takes the fresh scene's, whether it reloads a stored scene or the
  // fresh one's own. One that selects nothing leaves the selection made outside it (`useSelection`'s `initial`), and
  // `setSelection` narrows what it is given to the nodes that came back.
  if (!reset && stored) return;
  const selected = (fresh ?? create()).getSelection();
  if (selected.length > 0) scene.setSelection(selected);
}
