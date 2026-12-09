import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';

describe('an animation that ends this frame', () => {
  it('is no longer active, or listed live, from its own onDone', () => {
    let now = 0;
    const { animator, tick } = createHostedAnimator({ now: () => now, requestFrame: () => {}, cancelFrame: () => {} });
    const seen: [boolean, boolean, number][] = [];
    animator.tween({
      from: 0, to: 1, ms: 100, cancelKey: 'fade', onTick: () => {},
      onDone: () => seen.push([animator.isActive('fade'), animator.isActive(), animator.live().length]),
    });
    tick(now);
    now = 200;
    tick(now);
    expect(seen).toEqual([[false, false, 0]]);
  });
});
