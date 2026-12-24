import { act, renderHook } from '@testing-library/react';
import type { SnapDep } from '@weasel-js/core';
import { PIXELS } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { FREE_SNAP } from './guideSnap';
import { useTrialGuides } from './trialGuides';
import { useCameraRulers, useOfferedRulers } from './useTrialRulers';

describe('useOfferedRulers', () => {
  it('keeps its rulers across renders when the option is written inline', () => {
    const { result, rerender } = renderHook(() => {
      const guides = useTrialGuides(() => true);
      return useOfferedRulers({ unit: { system: PIXELS }, lengths: [10, 50] }, 'down', guides);
    });
    const first = result.current;
    expect(first).not.toBeNull();
    rerender();
    expect(result.current).toBe(first);
  });
});

describe('useCameraRulers', () => {
  it.each([
    ['near', [4, 0.25]],
    ['far', [0.25, 4]],
  ])('snaps each of two cameras by its own zoom, the %s one offered last', (_, zooms) => {
    const { result } = renderHook(() => {
      const guides = useTrialGuides(() => true);
      const first = useCameraRulers(true, 'down', guides);
      const second = useCameraRulers(true, 'down', guides);
      return { guides, cameras: [first, second] };
    });
    act(() => {
      result.current.guides.store.addGuide({ id: 'g', axis: 'y', offset: 80 });
      result.current.guides.toggle('snap');
      result.current.cameras.forEach((camera, i) => {
        const zoom = zooms[i] ?? 1;
        const view = { x: 0, y: 0, scale: { x: zoom, y: zoom } };
        camera?.rulers.follow(view, { width: 400, height: 400 });
      });
    });
    // 10 world units off the guide: 2.5 px away at zoom 0.25, and 40 at zoom 4.
    const landed = result.current.cameras.map((camera) => {
      const provide = camera?.contribution.deps?.snap as (below: () => SnapDep) => SnapDep;
      const session = provide(() => {
        throw new Error('snapping is off');
      }).begin({ gesture: 'point', press: { x: 5, y: 70 } });
      const { y } = session.at({ x: 5, y: 70 }, FREE_SNAP).point;
      session.end();
      return y;
    });
    expect(landed).toEqual(zooms.map((zoom) => (zoom < 1 ? 80 : 70)));
  });
});
