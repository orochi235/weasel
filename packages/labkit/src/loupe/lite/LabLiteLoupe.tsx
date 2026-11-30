import {
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { type LabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import type { LoupePreset } from '../presets';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { LiteLoupe } from './LiteLoupe';
import { regionSourceAt } from './regionSource';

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
  const [body, setBody] = useState<HTMLElement | null>(null);
  const bodyRef = useMemo<RefObject<HTMLElement | null>>(() => ({ current: body }), [body]);
  const on = useSwitchOn(lab);
  const attachMarker = useCallback((el: HTMLElement | null) => {
    setBody(el?.closest<HTMLElement>('.lk-lab__body') ?? null);
  }, []);

  useEffect(() => {
    if (!lab) return;
    return lab.mount((client) =>
      regions ? (regionSourceAt(regions, document, client)?.sample?.(client) ?? null) : null,
    );
  }, [lab, regions]);

  return (
    <>
      <span hidden className="lk-lite-loupe" ref={attachMarker} />
      {body && <LiteLoupe hostRef={bodyRef} enabled={on} />}
    </>
  );
}

/** The lite loupe as a lab preset: `<Lab loupe={LOUPE_LITE}>`. A lab passing it never loads the full loupe. */
export const LOUPE_LITE: LoupePreset = {
  id: 'lk-loupe-lite',
  mount: () => <LabLiteLoupe />,
};
