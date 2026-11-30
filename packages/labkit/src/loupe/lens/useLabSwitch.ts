import { useEffect } from 'react';
import type { LabLoupeSwitch } from '../../trial/loupeSwitch';
import type { LensSources } from '../sources/lensSource';
import { sampleOf } from '../sources/sampling';
import type { LensApi } from './lensApi';

/**
 * Reports a lab's loupe to the lab's switch, with how it samples, and turns its latched Glass lens on and off as the
 * switch does. A lens that cannot open, or that closes some other way (its key, an undo), turns the switch off.
 * Unmounting leaves the lens scene as it is: no close is written into its history.
 */
export function useLabSwitch<C>(
  lab: LabLoupeSwitch | null,
  api: LensApi<C>,
  sources: LensSources<C>,
): void {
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
      if (lab.on() && api.latched() === null) lab.setOn(false);
    };
    latch();
    const offSwitch = lab.subscribe(latch);
    const offScene = api.scene.subscribe(() => {
      if (!latching && lab.on() && api.latched() === null) lab.setOn(false);
    });
    const live = sampleOf(sources.live);
    const pixels = sampleOf(sources.pixels);
    const unmount = lab.mount((client) => live(client) ?? pixels(client));
    return () => {
      // Before the mount's release, which turns the switch off and would otherwise close the lens with an op.
      offSwitch();
      offScene();
      unmount();
    };
  }, [lab, api, sources]);
}
