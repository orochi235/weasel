import { useContext, useEffect, useSyncExternalStore } from 'react';
import { useLabBodyMarker } from '../../lab/labBody';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import type { LoupePreset } from '../presets';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { LiteLoupe } from './LiteLoupe';
import { liteSourceOf } from './liteSource';
import { LabOwnedLiteContext } from './secondLoupe';

const NO_SWITCH = { subscribe: () => () => {}, on: () => false };

/** Whether the lab's switch is on, and false with no lab around. */
function useSwitchOn(lab: LabLoupeSwitch | null): boolean {
  const { subscribe, on } = lab ?? NO_SWITCH;
  return useSyncExternalStore(subscribe, on, on);
}

/**
 * The lite loupe over a lab's body: one hover lens showing the region under it, which the trial toolbar's Loupe
 * toggle turns on, and whose regions the Eyedropper samples. Mounted by `<Lab loupe={LOUPE_LITE}>`.
 */
export function LabLiteLoupe() {
  const lab = useContext(LabLoupeSwitchContext);
  const regions = useContext(LensRegionsContext);
  const { body, bodyRef, attachMarker } = useLabBodyMarker();
  const on = useSwitchOn(lab);

  useEffect(() => {
    if (!lab) return;
    const source = regions ? liteSourceOf(regions) : null;
    return lab.mount((client, doc) => source?.sample?.(client, undefined, doc) ?? null);
  }, [lab, regions]);

  return (
    <>
      <span hidden className="lk-lite-loupe" ref={attachMarker} />
      {body && (
        <LabOwnedLiteContext.Provider value={true}>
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
