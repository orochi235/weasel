/** Which camera's rulers a trial's guides snap through, as cameras offer and withdraw them. */

import { act, renderHook } from '@testing-library/react';
import type { Rulers } from '@weasel-js/guides';
import { describe, expect, it } from 'vitest';
import { type RulersTarget, useTrialGuides } from './trialGuides';

/** A camera at zoom 1, its world's y running down the screen (`yDir` 1) or up it (-1). */
function camera(yDir: 1 | -1): RulersTarget {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  return { rulers: { get: () => ({ view }) } as unknown as Rulers, yDir };
}

/** Guides with one horizontal guide at y 80, shown and snapping. */
function mount() {
  const { result } = renderHook(() => useTrialGuides(() => true));
  act(() => {
    result.current.store.addGuide({ id: 'g', axis: 'y', offset: 80 });
    result.current.toggle('snap');
  });
  return result;
}

describe('useTrialGuides', () => {
  it('snaps through a camera withdrawn and offered again within one commit', () => {
    const guides = mount();
    act(() => {
      guides.current.offer(camera(1))();
      guides.current.offer(camera(1));
    });
    expect(guides.current.offered).toBe(true);
    expect(guides.current.snap({ x: 5, y: 78 })).toEqual({ x: 5, y: 80 });
  });

  it('snaps through the camera offered last when it is re-offered over another', () => {
    const guides = mount();
    act(() => {
      guides.current.offer(camera(-1));
    });
    act(() => {
      guides.current.offer(camera(1))();
      guides.current.offer(camera(1));
    });
    // Through the y-up camera, y 78 is world y -78: nowhere near the guide.
    expect(guides.current.snap({ x: 5, y: 78 })).toEqual({ x: 5, y: 80 });
  });

  it('stops offering once every camera withdraws', () => {
    const guides = mount();
    act(() => {
      guides.current.offer(camera(1))();
    });
    expect(guides.current.offered).toBe(false);
    expect(guides.current.snap({ x: 5, y: 78 })).toEqual({ x: 5, y: 78 });
  });
});
