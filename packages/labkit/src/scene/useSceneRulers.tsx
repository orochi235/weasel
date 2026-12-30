import type { SceneCanvasSnap, SurfaceContribution } from '@weasel-js/core';
import { createGuidesLayer, guideSnapSource } from '@weasel-js/guides';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { type ReactNode, useContext, useId, useMemo } from 'react';
import { trialRulersEntry } from '../rulers/rulersEntry';
import { TrialGuidesContext } from '../rulers/trialGuides';
import type { RulersOption } from '../rulers/types';
import { useOfferedRulers } from '../rulers/useTrialRulers';

/** What a scene canvas installs for its trial's rulers, beside the props it was given. */
export interface SceneRulers<TLayers, TPose = unknown> {
  ambient: readonly SurfaceContribution[] | undefined;
  layers: TLayers;
  snap: SceneCanvasSnap<TPose> | undefined;
  layerOrder: string[] | undefined;
  chrome: ReactNode;
}

interface Given<TLayers, TPose> {
  ambient?: readonly SurfaceContribution[];
  layers?: TLayers;
  snap?: SceneCanvasSnap<TPose>;
  layerOrder?: string[];
}

/** Whether a render layer's id is one the scene paints under: the whole scene, or one of its layers. */
const isSceneLayer = (id: string): boolean => id === 'scene' || id.startsWith('scene:');

/** `order` with `name` in it where a layer anchored `after: 'scene'` draws: past the last of the scene's layers it
 *  names, else on top. */
function orderedAfterScene(order: readonly string[], name: string): string[] {
  let at = -1;
  order.forEach((id, i) => {
    if (isSceneLayer(id)) at = i;
  });
  return at < 0 ? [...order, name] : [...order.slice(0, at + 1), name, ...order.slice(at + 1)];
}

/**
 * The trial's rulers on a `<SceneCanvas>`, as draw wires its own: the rulers' contribution among `ambient`, the guides
 * drawn over the scene, and the guides among the snap sources while the trial snaps to them. Guide edits are the
 * trial's guides steps, on the scene's history, which the trial's Undo steps. Outside a trial, or with no `option`, the props pass through.
 */
export function useSceneRulers<TLayers extends object | undefined, TPose>(
  option: RulersOption | undefined,
  given: Given<TLayers, TPose>,
): SceneRulers<TLayers | undefined, TPose> {
  const guides = useContext(TrialGuidesContext);
  const rulers = useOfferedRulers(option, 'down', guides);
  const shown = guides?.shown;
  const shownNow = guides?.shownNow;
  const subscribeShown = guides?.subscribeShown;
  const getGuides = guides?.getGuides;
  const subscribe = guides?.subscribe;
  const commit = guides?.commit;
  const snappingNow = guides?.snapping;
  // Through the trial's guides step, as on a camera.
  const entry = useMemo(
    () =>
      rulers && shownNow && subscribeShown && commit
        ? trialRulersEntry(
            rulers,
            { now: shownNow, subscribe: subscribeShown },
            { applyOps: () => commit },
          )
        : null,
    [rulers, shownNow, subscribeShown, commit],
  );
  const ambient = useMemo(
    () => (entry ? [...(given.ambient ?? []), entry] : given.ambient),
    [entry, given.ambient],
  );
  const drawn = shown?.guides === true;
  // The trial's guides as a layer and a snap source. No caller picks a name with React's id in it, so it cannot
  // collide with a layer, a source or a preset's, an included one or one registered later included.
  const name = `lk-guides:${useId()}`;
  const layers = useMemo(() => {
    if (!rulers || !getGuides) return given.layers;
    const layer = createGuidesLayer({
      id: name,
      getGuides: () => (drawn ? rulers.settled(getGuides()) : []),
      ...(subscribe ? { subscribe } : {}),
      extent: 'full',
    });
    return { ...given.layers, [name]: { layer, after: 'scene' } } as TLayers;
  }, [rulers, getGuides, subscribe, drawn, name, given.layers]);
  // A listed order draws only what it names, so the guides join it.
  const installed = rulers !== null && getGuides !== undefined;
  const layerOrder = useMemo(
    () =>
      installed && given.layerOrder ? orderedAfterScene(given.layerOrder, name) : given.layerOrder,
    [installed, given.layerOrder, name],
  );
  const source = useMemo(
    () =>
      getGuides && snappingNow
        ? // A snap session keeps the sources it began with, so the switches are read on each sample.
          guideSnapSource({ getGuides: () => (snappingNow() ? getGuides() : []), id: name })
        : null,
    [getGuides, snappingNow, name],
  );
  const snapping = shown?.snap === true && drawn;
  const snap = useMemo(() => {
    if (!rulers || !source || !snapping) return given.snap;
    return { ...given.snap, sources: [...(given.snap?.sources ?? []), source] };
  }, [rulers, source, snapping, given.snap]);
  return {
    ambient,
    layers,
    snap,
    layerOrder,
    chrome: rulers && shown?.rulers ? <Rulers rulers={rulers} /> : null,
  };
}
