import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import type { AnimationHandle, Animator } from './types';

function host() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  hosted.tick(0);
  const advance = (ms: number): void => {
    for (const end = now + ms; now < end;) {
      now = Math.min(now + 10, end);
      hosted.tick(now);
    }
  };
  return { animator: hosted.animator, advance };
}

const tween = (animator: Animator, onCancel?: () => void): AnimationHandle =>
  animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onCancel });

describe('a composite refusing another animator\'s animation', () => {
  it('cancels what the refused stagger item started on this one', () => {
    const { animator } = host();
    const { animator: other } = host();
    expect(() => animator.stagger([0], 0, () => {
      tween(animator);
      return tween(other);
    })).toThrow(/item 0's factory returned another animator's animation/);
    expect(animator.isActive()).toBe(false);
  });

  it('reports the refusal though an earlier item throws as it is canceled', () => {
    const { animator } = host();
    const { animator: other } = host();
    expect(() => animator.stagger([0, 1], 0, (i) => (i === 0
      ? tween(animator, () => { throw new Error('cleanup'); })
      : tween(other)))).toThrow(/item 1's factory returned another animator's animation/);
    expect(animator.isActive()).toBe(false);
  });

  it('cancels what the refused loop pass started on this one', () => {
    const { animator } = host();
    const { animator: other } = host();
    expect(() => animator.loop(() => {
      tween(animator);
      return tween(other);
    })).toThrow(/pass 0's factory returned another animator's animation/);
    expect(animator.isActive()).toBe(false);
  });
});

it('cancels what a loop pass started before it threw', () => {
  const { animator } = host();
  expect(() => animator.loop(() => {
    tween(animator);
    throw new Error('factory');
  })).toThrow('factory');
  expect(animator.isActive()).toBe(false);
});
