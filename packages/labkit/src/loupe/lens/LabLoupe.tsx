import { useLatest } from '@weasel-js/react';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { useContext, useEffect, useMemo, useReducer, useState } from 'react';
import type { LabContribution } from '../../chrome/labTypes';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import { LOUPE_FULL } from '../presets';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { createLensRegions, type LensRegions } from '../regions/lensRegions';
import { createRoutedSource } from '../regions/routedSource';
import { sampleOf } from '../sources/sampling';
import { createCloneSource } from './cloneSource';
import { LensActions } from './LensActions';
import { LensOverlay } from './LensOverlay';
import { createLensApi, type LensApi, useLensFocus } from './lensApi';
import { createLensScene } from './lensScene';
import type { LensSource, LensSources } from './lensSource';
import { useFrameSchedule } from './useFrameSchedule';
import { useLabBody } from './useLabBody';
import { useLensRemeasure } from './useLensRemeasure';

/** A plain lab compares nothing, so the opposite preset clears a lens's comparison. */
const NO_COMPARISON = () => null;

/** A lab loupe's sources: each routed to the region under a lens's reticle, with `clone` where no region is Live. */
export function createLabLoupeSources<C>(
  regions: LensRegions<C>,
  clone: LensSource<C>,
): Required<Pick<LensSources<C>, 'live' | 'pixels'>> {
  return {
    live: createRoutedSource(regions, 'live', clone),
    pixels: createRoutedSource(regions, 'pixels', null),
  };
}

/** Reports the loupe to the lab's switch, and turns its latched Glass lens on and off as the switch does. */
function useLabSwitch(
  lab: LabLoupeSwitch | null,
  api: LensApi<null>,
  sources: LensSources<null>,
): void {
  useEffect(() => {
    if (!lab) return;
    const live = sampleOf(sources.live);
    const pixels = sampleOf(sources.pixels);
    return lab.mount((client) => live(client) ?? pixels(client));
  }, [lab, sources]);
  useEffect(() => {
    if (!lab) return;
    let latching = false;
    const latch = () => {
      latching = true;
      try {
        api.latchGlass(lab.on());
      } finally {
        latching = false;
      }
    };
    latch();
    const offSwitch = lab.subscribe(latch);
    // A latched lens closed some other way, by its key or an undo, turns the switch off.
    const offScene = api.scene.subscribe(() => {
      if (!latching && lab.on() && api.latched() === null) lab.setOn(false);
    });
    return () => {
      offSwitch();
      offScene();
    };
  }, [lab, api]);
}

/**
 * A lab's own lenses: the lens canvas over the lab body, the lens actions in the Loupe keymap (Alt+L), and its hint.
 * Each lens shows what the region under its reticle declares, and a copy of the trial there
 * ({@link createCloneSource}) where none is declared. The trial toolbar's Loupe toggle latches a Glass lens to the
 * pointer. Lenses last as long as the lab does and are never stored. Every `<Lab>` mounts it, as `LOUPE_FULL`.
 */
export function LabLoupe() {
  const [scene] = useState(createLensScene<null>);
  const { body, bodyRef, frameRef, pointer, attachMarker } = useLabBody();
  const { focus, onFocusLens } = useLensFocus();
  const onFrame = useFrameSchedule();
  const regions = useContext(LensRegionsContext) as LensRegions<null> | null;
  const lab = useContext(LabLoupeSwitchContext);
  const [clone] = useState(() => createCloneSource<null>({ onFrame }));
  const [sources] = useState<LensSources<null>>(() =>
    createLabLoupeSources(regions ?? createLensRegions<null>(), clone),
  );
  const sourcesRef = useLatest(sources);
  const [api] = useState(() =>
    createLensApi(scene, { body: bodyRef, frame: frameRef, pointer, focus, sources: sourcesRef }),
  );
  useLabSwitch(lab, api, sources);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const remeasured = useMemo(() => [clone], [clone]);
  useLensRemeasure(remeasured, body, rerender);

  return (
    <>
      <span hidden className="lk-lab-loupe" ref={attachMarker} />
      <LensOverlay scene={scene} sources={sources} onFocusLens={onFocusLens} />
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
