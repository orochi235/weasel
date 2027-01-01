import { useLatest } from '@weasel-js/react';
import { useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useLabBodyMarker } from '../../lab/labBody';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import type { LoupePreset } from '../presets';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { LiteLoupe } from './LiteLoupe';
import { liteSourceOf } from './liteSource';
import { LabOwnedLiteContext, type ReadThroughLens } from './secondLoupe';

const NO_SWITCH = { subscribe: () => () => {}, on: () => false };

/** Whether the lab's switch is on, and false with no lab around. */
function useSwitchOn(lab: LabLoupeSwitch | null): boolean {
  const { subscribe, on } = lab ?? NO_SWITCH;
  return useSyncExternalStore(subscribe, on, on);
}

/**
 * The lite loupe over a lab's body: one hover lens showing the region under it, which the trial toolbar's Loupe
 * toggle turns on. The Eyedropper takes what the lens shows where it covers the click, and the regions' color elsewhere. Mounted by `<Lab loupe={LOUPE_LITE}>`.
 */
export function LabLiteLoupe() {
  const lab = useContext(LabLoupeSwitchContext);
  const regions = useContext(LensRegionsContext);
  const { body, bodyRef, attachMarker } = useLabBodyMarker();
  const on = useSwitchOn(lab);
  const lens = useRef<ReadThroughLens | null>(null);

  const source = useLatest(useMemo(() => (regions ? liteSourceOf(regions) : null), [regions]));
  useEffect(() => {
    if (!lab) return;
    return lab.mount((client, doc) => {
      const shown = lens.current?.(client, doc);
      return shown ? shown.hex : (source.current?.sample?.(client, undefined, doc) ?? null);
    });
  }, [lab, source]);

  return (
    <>
      <span hidden className="lk-lite-loupe" ref={attachMarker} />
      {body && (
        <LabOwnedLiteContext.Provider value={lens}>
          <LiteLoupe hostRef={bodyRef} enabled={on} />
        </LabOwnedLiteContext.Provider>
      )}
    </>
  );
}

/** The lite loupe as a lab preset: `<Lab loupe={LOUPE_LITE}>`. A lab passing it never loads the full loupe. */
export const LOUPE_LITE: LoupePreset = {
  id: 'lk-loupe-lite',
  mount: () => <LabLiteLoupe />,
};
