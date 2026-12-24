import { describe, expect, it, vi } from 'vitest';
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

describe('staggers returned to one another', () => {
  it.each([2, 3])('ends the one that closes a ring of %i, and then the rest', (size) => {
    const { animator, advance } = host();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const canceled: string[] = [];
    animator.watch((e) => { if (e.type === 'cancel') canceled.push(e.animation.label!); });
    const ring: AnimationHandle[] = [];
    for (let i = 0; i < size; i++) {
      ring.push(animator.stagger([i], () => 50, () => ring[(i + 1) % size]!, { label: `s${i}` }));
    }
    advance(100);
    expect(canceled).toEqual([`s${size - 1}`]);
    expect(animator.isActive()).toBe(false);
    expect(String(error.mock.calls[0]?.at(-1))).toMatch(/item 0's factory returned its own stagger, or one waiting on it/);
    error.mockRestore();
  });

  it('lets two staggers wait on one child', () => {
    const { animator, advance } = host();
    const shared = animator.stagger([0], 0, () => tween(animator));
    const ends: string[] = [];
    animator.watch((e) => { if (e.type === 'end' && e.animation.label) ends.push(e.animation.label); });
    animator.stagger([0], () => 20, () => shared, { label: 'a' });
    animator.stagger([0], () => 20, () => shared, { label: 'b' });
    advance(60);
    expect(ends).toEqual([]);
    advance(60);
    expect(ends).toEqual(['a', 'b']);
    expect(animator.isActive()).toBe(false);
  });
});
