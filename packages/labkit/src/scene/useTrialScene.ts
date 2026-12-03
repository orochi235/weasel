import { type Scene, type SerializedScene, useLatest } from '@weasel-js/core';
import { useEffect, useRef, useState } from 'react';
import type { RenderContext } from '../instrument/types';
import { useTrialResets } from '../trial/trialResets';
import { sceneResetsOf } from './sceneResets';

const STACK_ONLY: ReadonlySet<string> = new Set(['restore', 'clear', 'prune', 'drop', 'branch']);

/** The state of an instrument whose subject is a weasel scene: the scene as
 *  `toJSON` wrote it, or `null` before anyone has edited it. */
export interface SceneTrialState<TData = unknown, TLayer extends string = string, TPose = unknown> {
  scene: SerializedScene<TData, TLayer, TPose> | null;
}

/**
 * The live scene of the trial around the caller, kept in step with the
 * trial's `state.scene` so persistence, Clone, Reset and snapshots carry it.
 *
 * `create` builds the scene a fresh trial opens on — its layers, registries and
 * initial nodes — and is called again for its contents whenever `state.scene`
 * goes back to `null`, and on every Reset, which also selects what it selects, if anything. A stored scene loads into a
 * `create`d one, so options the JSON cannot carry still apply. Every edit the
 * scene's history records is written back to the state; edits made elsewhere
 * load into the same `Scene`, so a canvas holding it keeps its reference.
 */
export function useTrialScene<
  TData,
  TLayer extends string,
  TPose,
  TS extends SceneTrialState<TData, TLayer, TPose>,
>(
  ctx: Pick<RenderContext<TS, unknown>, 'state' | 'setState'>,
  create: () => Scene<TData, TLayer, TPose>,
): Scene<TData, TLayer, TPose> {
  const stored = ctx.state.scene;
  const resets = useTrialResets();
  const [scene] = useState(() => {
    const fresh = create();
    if (stored) fresh.loadState(stored);
    return fresh;
  });
  // The JSON this hook last saw in `state.scene`, written or loaded. Anything
  // else arriving there came from outside.
  const known = useRef(stored);
  // Every JSON this hook wrote: two edits between a render and its effect
  // leave that render holding the earlier one, which is not from outside.
  const written = useRef(new WeakSet<object>());
  const latest = useLatest({ setState: ctx.setState, create });

  const arrivals = useState(() => createSceneArrivals(scene))[0];
  useEffect(() => arrivals.dispose, [arrivals]);

  useEffect(
    () =>
      // A step that only moves the stacks changes no node; `loadState` clears them before it builds its nodes,
      // and writing the scene back then would store it empty, or echo another tab's write.
      scene.history.observe((step) => {
        if (STACK_ONLY.has(step.kind) || arrivals.waiting()) return;
        const json = scene.toJSON();
        known.current = json;
        written.current.add(json);
        latest.current.setState((prev) => ({ ...prev, scene: json }));
      }),
    [scene, latest, arrivals],
  );

  const resetsSeen = useRef(resets);
  useEffect(() => {
    const reset = resets !== resetsSeen.current;
    resetsSeen.current = resets;
    if (!reset && (stored === known.current || (stored && written.current.has(stored)))) return;
    known.current = stored;
    arrivals.arrive({ stored, reset: reset || !stored }, () => latest.current.create());
  }, [stored, resets, latest, arrivals]);

  return scene;
}

/** A state loaded from outside the scene; `reset` when it returns the scene to how the trial opened. */
interface Arrival<TData, TLayer extends string, TPose> {
  stored: SerializedScene<TData, TLayer, TPose> | null;
  reset: boolean;
}

/**
 * Loads states from outside into `scene`. One arriving while a journal is open waits for every journal to close,
 * since loading then would throw, and a commit meanwhile would write the scene it replaces; the latest arrival wins.
 */
function createSceneArrivals<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
) {
  let pending: {
    arrival: Arrival<TData, TLayer, TPose>;
    create: () => Scene<TData, TLayer, TPose>;
  } | null = null;
  let unwait: (() => void) | null = null;
  const settle = (): void => {
    unwait?.();
    unwait = null;
    if (!pending) return;
    const journal = scene.history.activeJournal?.();
    if (journal) {
      unwait = journal.subscribe(() => {
        // It notifies while still closing, before the scene lets it go.
        if (!journal.isActive()) queueMicrotask(settle);
      });
      return;
    }
    const { arrival, create } = pending;
    pending = null;
    load(scene, arrival, create);
  };
  return {
    arrive(
      arrival: Arrival<TData, TLayer, TPose>,
      create: () => Scene<TData, TLayer, TPose>,
    ): void {
      pending = { arrival, create };
      settle();
    },
    waiting: (): boolean => pending !== null,
    dispose(): void {
      unwait?.();
      unwait = null;
      pending = null;
    },
  };
}

function load<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  { stored, reset }: Arrival<TData, TLayer, TPose>,
  create: () => Scene<TData, TLayer, TPose>,
): void {
  if (stored) {
    scene.loadState(stored);
  } else {
    // The JSON carries no selection, so a Reset takes the fresh scene's too. One that selects nothing leaves the
    // selection made outside it (`useSelection`'s `initial`), narrowed to the nodes that came back.
    const fresh = create();
    scene.loadState(fresh.toJSON());
    const selected = fresh.getSelection();
    if (selected.length > 0) scene.setSelection(selected);
  }
  if (reset) sceneResetsOf(scene).emit();
}
