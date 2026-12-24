import { useKitSetting } from '@weasel-js/react';
import { PEN_CLOSE_HIT_PX } from './penPreviewLayer';

/** How near a draft's first point, in screen px, a click closes it: the tool's own option, else the
 *  `targets.penCloseHitPx` kit setting, else {@link PEN_CLOSE_HIT_PX}. Renders again when the setting changes. */
export function useCloseReachPx(option: number | undefined): number {
  const setting = useKitSetting('targets.penCloseHitPx');
  return option ?? setting ?? PEN_CLOSE_HIT_PX;
}
