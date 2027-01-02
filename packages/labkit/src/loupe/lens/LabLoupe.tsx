import { useLatest } from '@weasel-js/react';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { useContext, useMemo, useReducer, useState, useSyncExternalStore } from 'react';
import type { LabContribution } from '../../chrome/labTypes';
import { LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import { LOUPE_FULL } from '../presets';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { createLensRegions, type LensRegions } from '../regions/lensRegions';
import { createRoutedSource } from '../regions/routedSource';
import type { LensSource } from '../sources/lensSource';
import { useFrameSchedule } from '../sources/useFrameSchedule';
import { createCloneSource } from './cloneSource';
import { LensActions } from './LensActions';
import { LensOverlay } from './LensOverlay';
import { MAX_LENSES } from './lensActionDefs';
import { useLensFocus } from './lensApi';
import { addLensOps, applyLensOps, createLensScene, lensesOf } from './lensScene';
import type { LensScene, LensSettings, LoupePoint } from './lensTypes';
import { useLabBody } from './useLabBody';
import { useLabSwitch } from './useLabSwitch';
import { useLensApi } from './useLensApi';
import { type Remeasurable, useLensRemeasure } from './useLensRemeasure';

/** A plain lab compares nothing, so the opposite preset clears a lens's comparison. */
const NO_COMPARISON = () => null;

/** A lab loupe's sources, each routed to the region under a lens's reticle. Live shows a region's Live source, else its
 *  Pixels one, since a copy of a canvas can be blank, and `clone` where no region is declared. */
export function createLabLoupeSources<C>(
  regions: LensRegions<C>,
  clone: LensSource<C>,
): { live: LensSource<C> & Remeasurable; pixels: LensSource<C> & Remeasurable } {
  return {
    live: createRoutedSource(regions, 'live', createRoutedSource(regions, 'pixels', clone)),
    pixels: createRoutedSource(regions, 'pixels', null),
  };
}

/** A lens a lab loupe opens with: its body and reticle centers in lab-body px, and any settings besides the defaults. */
export interface ParkedLens {
  id: string;
  body: LoupePoint;
  reticle: LoupePoint;
  settings?: Partial<LensSettings<null>>;
}

/** What `<LabLoupe>` and `createFullLoupe` take. */
export interface LabLoupeProps {
  /** Lenses parked when the loupe mounts, as one undo step: at most `MAX_LENSES` (8), past which it throws a
   *  `RangeError`. */
  lenses?: readonly ParkedLens[];
}

export function createParkedScene(lenses: readonly ParkedLens[]): LensScene<null> {
  if (lenses.length > MAX_LENSES)
    throw new RangeError(
      `labkit: a loupe opens with at most ${MAX_LENSES} lenses, and was given ${lenses.length}`,
    );
  const scene = createLensScene<null>();
  const ops = lenses.flatMap((l) => addLensOps(scene, l.id, l, l.settings));
  applyLensOps(scene, ops);
  return scene;
}

/**
 * A lab's own lenses: the lens canvas over the lab body, the lens actions in the Loupe keymap (Alt+L), and its hint.
 * Each lens shows what the region under its reticle declares, and a copy of the trial there
 * ({@link createCloneSource}) where none is declared. The trial toolbar's Loupe toggle latches a Glass lens to the
 * pointer. Lenses last as long as the lab does and are never stored. Every `<Lab>` mounts it, as `LOUPE_FULL`.
 */
export function LabLoupe({ lenses = [] }: LabLoupeProps = {}) {
  const [scene] = useState(() => createParkedScene(lenses));
  const { body, bodyRef, frameRef, pointer, attachMarker } = useLabBody();
  const { focus, onFocusLens } = useLensFocus();
  const onFrame = useFrameSchedule(bodyRef);
  const regions = useContext(LensRegionsContext) as LensRegions<null> | null;
  const lab = useContext(LabLoupeSwitchContext);
  const [clone] = useState(() => createCloneSource<null>({ onFrame }));
  const [sources] = useState(() =>
    createLabLoupeSources(regions ?? createLensRegions<null>(), clone),
  );
  const sourcesRef = useLatest(sources);
  const api = useLensApi(scene, {
    body: bodyRef,
    frame: frameRef,
    pointer,
    focus,
    sources: sourcesRef,
  });
  useLabSwitch(lab, api, sources);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  // Routing comes first, so a lens handed to the clone source is placed before the clone looks again.
  const remeasured = useMemo(() => [sources.live, sources.pixels, clone], [sources, clone]);
  const visible = useSyncExternalStore(
    scene.subscribe,
    () => lensesOf(scene).length > 0,
    () => false,
  );
  useLensRemeasure(remeasured, body, rerender, undefined, visible);

  return (
    <>
      <span hidden className="lk-lab-loupe" ref={attachMarker} />
      <LensOverlay scene={scene} sources={sources} onFocusLens={onFocusLens} riding={api.latched} />
      <LensActions api={api} bodyRef={bodyRef} opposite={NO_COMPARISON} />
      <KeymapHint className="lk-lab-loupe-hint" />
    </>
  );
}

/** {@link LOUPE_FULL} as a lab contribution, for a lab that mounts its loupe through `labChrome` with
 *  `loupe={false}`. */
export const labLoupe: LabContribution = {
  id: LOUPE_FULL.id,
  region: 'overlay',
  render: () => <LabLoupe />,
};
