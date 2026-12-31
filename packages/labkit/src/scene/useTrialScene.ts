import { type Scene, type SerializedScene } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { useEffect, useRef, useState } from 'react';
import type { RenderContext } from '../instrument/types';
import { useTrialResets } from '../trial/trialResets';
import { sceneArrivalsOf } from './sceneArrivals';
import { followJournals } from './sceneTrialHistory';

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
 * scene's history records is written back to the state, and every step of a journal open on it, its cancel included,
 * so the state is the live document the trial's saved undo describes; edits made elsewhere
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

  const arrivals = sceneArrivalsOf(scene);
  useEffect(() => arrivals.connect(), [arrivals]);

  useEffect(() => {
    // A step that only moves the stacks changes no node; `loadState` clears them before it builds its nodes,
    // and writing the scene back then would store it empty, or echo another tab's write.
    const write = (step: { kind: string }): void => {
      if (STACK_ONLY.has(step.kind) || arrivals.waiting()) return;
      const json = scene.toJSON();
      known.current = json;
      written.current.add(json);
      latest.current.setState((prev) => ({ ...prev, scene: json }));
    };
    // The saved history holds every open journal as the entry its commit would record, so the saved scene is the
    // live document too: a step inside a journal is written, and a cancel writes its edits back out.
    const stops = [scene.history.observe(write), followJournals(scene, (j) => j.observe(write))];
    return () => {
      for (const stop of stops) stop();
    };
  }, [scene, latest, arrivals]);

  const resetsSeen = useRef(resets);
  useEffect(() => {
    const reset = resets !== resetsSeen.current;
    resetsSeen.current = resets;
    if (!reset && (stored === known.current || (stored && written.current.has(stored)))) return;
    known.current = stored;
    arrivals.arrive({
      stored,
      reset: reset || !stored,
      create: () => latest.current.create(),
    });
  }, [stored, resets, latest, arrivals]);

  return scene;
}
