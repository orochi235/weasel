import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import { createTarget } from './target';

function host() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: hosted.animator, step: (t: number) => { now = t; hosted.tick(t); } };
}

/** A number target whose committed value another writer can change, which `overwritten` reports. */
function written() {
  let value = 0;
  let mine = 0;
  const target = createTarget<number>({
    get: () => value,
    set: (v) => { value = v; mine = v; },
    overwritten: () => value !== mine,
  });
  return { target, read: () => value, writeOver: (v: number) => { value = v; } };
}

describe('a target that says another writer has its committed value', () => {
  it('keeps that writer\'s value when a coast on it is canceled', () => {
    const { animator, step } = host();
    const { target, read, writeOver } = written();
    animator.decay({ target, velocity: 100, friction: 0.5, cancelKey: 'k' });
    step(0);
    step(100);
    writeOver(-50);
    animator.cancelKey('k');
    expect(read()).toBe(-50);
  });

  it('keeps that writer\'s value when its animations are stopped', () => {
    const { animator, step } = host();
    const { target, read, writeOver } = written();
    animator.tween({ target, to: 100, ms: 1000 });
    step(0);
    step(300);
    writeOver(7);
    target.stop();
    expect(read()).toBe(7);
  });

  it('commits where a coast stopped when no one else wrote it', () => {
    const { animator, step } = host();
    const { target, read } = written();
    animator.decay({ target, velocity: 100, friction: 0.5, cancelKey: 'k' });
    step(0);
    step(100);
    animator.cancelKey('k');
    expect(read()).toBeGreaterThan(0);
  });
});
