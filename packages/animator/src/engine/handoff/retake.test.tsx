import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { element, setup } from './testing/fakeAnimate';

describe('a run taken back going forward', () => {
  it('carries on from where it stands when taken back by a pass a loop starts at its end', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    act(() => { animator.tween({ target: e.target, to: { x: 100 }, ms: 10000, easing: linear, compositor: 'auto' }); });
    let passes = 0;
    let lp!: ReturnType<typeof animator.loop>;
    act(() => {
      lp = animator.loop((_, next) => {
        passes += 1;
        // The third pass is pass 0 again, started at its end as the loop plays backward.
        if (passes === 3) animator.tween({ target: e.target, to: e.target.committed(), ms: 1000 });
        return animator.tween({ from: 0, to: 1, ms: 1000, easing: linear, onTick: () => {}, onDone: next });
      }, { count: 2 });
    });
    step(0);
    step(1000);
    step(500);
    act(() => { lp.setTimeScale(-1); });
    step(600);
    expect(passes).toBe(3);
    expect(e.target.read().x).toBeCloseTo(21, 6);
    step(100);
    expect(e.target.read().x).toBeCloseTo(22, 6);
  });
});
