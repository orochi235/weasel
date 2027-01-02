import { useMemo } from 'react';
import { useKitSetting } from '@weasel-js/react';
import type { Affordance } from 'affordances/types';
import { targetSizesPx } from 'core/device/targets';
import { useTargetBasePx } from 'core/device/useTargetBasePx';
import { chromeAffordances, type ChromeAffordanceOptions } from '../hitTargets/affordanceAt';

/** {@link chromeAffordances} sized by the device scale on the `targets` kit settings; an explicit `handleHitRadius` wins. */
export function useChromeAffordances(
  opts: Pick<ChromeAffordanceOptions, 'targetScale' | 'handleHitRadius' | 'rotationBadge' | 'policy' | 'getAnchorState' | 'edgeHandles' | 'selectionChrome'>,
): Affordance[] {
  const { targetScale, handleHitRadius, rotationBadge, policy, getAnchorState, edgeHandles, selectionChrome } = opts;
  const sizes = targetSizesPx(targetScale, useTargetBasePx());
  const segmentHitRadius = useKitSetting('targets.segmentHitPx');
  return useMemo(() => chromeAffordances({
    handleHitRadius: handleHitRadius ?? sizes.handle,
    anchorHitRadius: sizes.anchor,
    segmentHitRadius,
    rotateBandPx: sizes.rotationDistance,
    rotationBadge,
    policy,
    edgeHandles,
    ...(getAnchorState ? { getAnchorState } : {}),
    ...(selectionChrome ? { selectionChrome } : {}),
  }), [sizes.handle, sizes.anchor, segmentHitRadius, sizes.rotationDistance, handleHitRadius, rotationBadge, policy, getAnchorState, edgeHandles, selectionChrome]);
}
