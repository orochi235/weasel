import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import type { AnimationHandle } from './types';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  hosted.tick(0);
  const step = (ms: number): void => { now += ms; hosted.tick(now); };
  const { animator } = hosted;
  const started: string[] = [];
  const ended: string[] = [];
  const item = (name: string): AnimationHandle => {
    started.push(name);
    return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onDone: () => ended.push(name) });
  };
  const inner = (): AnimationHandle => animator.stagger(['a', 'b'], 50, item);
  return { animator, step, started, ended, item, inner };
}

describe('a stagger started while the animator plays backward', () => {
  it('runs forward inside a stagger turned forward', () => {
    const { animator, step, started, ended, inner } = setup();
    const outer = animator.stagger([0, 1], 100, (i) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => {} })
      : inner()));
    step(50);
    animator.setTimeScale(-1);
    outer.setTimeScale(-1);
    for (let i = 0; i < 30; i++) step(10);
    expect(started).toEqual(['a', 'b']);
    expect(ended).toEqual(['a', 'b']);
  });

  it('runs forward once its caller turns it forward', () => {
    const { animator, step, started, ended, inner } = setup();
    animator.setTimeScale(-1);
    inner().setTimeScale(-1);
    for (let i = 0; i < 20; i++) step(10);
    expect(started).toEqual(['a', 'b']);
    expect(ended).toEqual(['a', 'b']);
    expect(animator.isActive()).toBe(false);
  });

  it('runs forward as a pass of a loop turned forward', () => {
    const { animator, step, started } = setup();
    const loop = animator.loop((pass, next) => (pass === 0
      ? animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onDone: next })
      : animator.stagger(['a', 'b'], 50, (name) => {
        started.push(name);
        return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onDone: name === 'b' ? next : undefined });
      })), { count: 2 });
    step(50);
    animator.setTimeScale(-1);
    loop.setTimeScale(-1);
    for (let i = 0; i < 40; i++) step(10);
    expect(started).toEqual(['a', 'b']);
    expect(animator.isActive()).toBe(false);
  });

  it('ends having started nothing where it is left running backward', () => {
    const { animator, step, started, inner } = setup();
    animator.setTimeScale(-1);
    inner();
    step(10);
    step(10);
    expect(started).toEqual([]);
    expect(animator.isActive()).toBe(false);
  });
});
