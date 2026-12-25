import type { FeaturePreset, SceneCanvasSnap, SurfaceContribution } from '@weasel-js/core';
import { createGuidesLayer, guideSnapSource } from '@weasel-js/guides';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { type ReactNode, useContext, useMemo } from 'react';
import { trialRulersEntry } from '../rulers/rulersEntry';
import { TrialGuidesContext } from '../rulers/trialGuides';
import type { RulersOption } from '../rulers/types';
import { useOfferedRulers } from '../rulers/useTrialRulers';

/** What a scene canvas installs for its trial's rulers, beside the props it was given. */
export interface SceneRulers<TLayers> {
  ambient: readonly SurfaceContribution[] | undefined;
  layers: TLayers;
  snap: SceneCanvasSnap | undefined;
  chrome: ReactNode;
}

interface Given<TLayers> {
  ambient?: readonly SurfaceContribution[];
  layers?: TLayers;
  snap?: SceneCanvasSnap;
  features?: readonly FeaturePreset[];
}

/** The name the trial's guides take as a layer and a snap source: `lk-guides`, suffixed past any `given` uses. */
function guidesName({ layers, snap, features = [] }: Given<object | undefined>): string {
  const taken = new Set([
    ...Object.keys(layers ?? {}),
    ...(snap?.sources ?? []).map((s) => s.id),
    ...features.flatMap((f) => [
      ...Object.keys(f.layers ?? {}),
      ...(f.snapSources ?? []).map((s) => s.id),
    ]),
  ]);
  let name = 'lk-guides';
  for (let n = 2; taken.has(name); n++) name = `lk-guides-${n}`;
  return name;
}

/**
 * The trial's rulers on a `<SceneCanvas>`, as draw wires its own: the rulers' contribution among `ambient`, the guides
 * drawn over the scene, and the guides among the snap sources while the trial snaps to them. Guide edits are the
 * trial's guides steps, on the scene's history, which the trial's Undo steps. Outside a trial, or with no `option`, the props pass through.
 */
export function useSceneRulers<TLayers extends object | undefined>(
  option: RulersOption | undefined,
  given: Given<TLayers>,
): SceneRulers<TLayers | undefined> {
  const guides = useContext(TrialGuidesContext);
  const rulers = useOfferedRulers(option, 'down', guides);
  const shown = guides?.shown;
  const shownNow = guides?.shownNow;
  const subscribeShown = guides?.subscribeShown;
  const getGuides = guides?.getGuides;
  const subscribe = guides?.subscribe;
  const commit = guides?.commit;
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
  const name = guidesName(given);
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
  const source = useMemo(
    () => (getGuides ? guideSnapSource({ getGuides, id: name }) : null),
    [getGuides, name],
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
    chrome: rulers && shown?.rulers ? <Rulers rulers={rulers} /> : null,
  };
}
