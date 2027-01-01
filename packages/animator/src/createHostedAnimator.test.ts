import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import { tweenVertexColors } from './colorHelpers';

describe('createHostedAnimator', () => {
  it('runs on the frames its host calls, forward and back on a followed clock', () => {
    let now = 0;
    let asked = 0;
    const hosted = createHostedAnimator({ now: () => now, requestFrame: () => { asked++; } });
    const seen: number[] = [];
    hosted.animator.tween({ from: 0, to: 100, ms: 100, easing: 'linear', onTick: (v) => seen.push(v) });
    expect(asked).toBeGreaterThan(0);
    hosted.follow(0, 1);
    hosted.follow(50, 1);
    hosted.follow(25, -1);
    expect(seen.at(-2)).toBeCloseTo(50);
    expect(seen.at(-1)).toBeCloseTo(25);
    now = 1000;
    hosted.dispose();
    hosted.tick(1000);
    expect(seen.at(-1)).toBeCloseTo(25);
  });

  it('calls a host written as a class on itself, `now` as well as `requestFrame`', () => {
    class Host {
      t = 0;
      now(): number { return this.t; }
      requestFrame(): void {}
    }
    const host = new Host();
    const hosted = createHostedAnimator(host);
    const seen: number[] = [];
    hosted.animator.tween({ from: 0, to: 100, ms: 100, easing: 'linear', onTick: (v) => seen.push(v) });
    host.t = 50;
    hosted.tick(50);
    expect(seen.at(-1)).toBeCloseTo(50);
  });

  it('cancels an animation started after dispose, rather than leaving it active with no frame to run it', async () => {
    const hosted = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    hosted.dispose();
    let canceled = 0;
    hosted.animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onCancel: () => { canceled++; } });
    const release = hosted.animator.keepAlive();
    await Promise.resolve();
    expect(hosted.animator.isActive()).toBe(false);
    expect(canceled).toBe(1);
    release();
  });

  it('cancels an animation a cancel observer starts while dispose cancels everything', async () => {
    const hosted = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const { animator } = hosted;
    let restarted = false;
    animator.watch((e) => {
      if (e.type !== 'cancel' || restarted) return;
      restarted = true;
      animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    });
    animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    hosted.dispose();
    expect(restarted).toBe(true);
    await Promise.resolve();
    expect(animator.isActive()).toBe(false);
  });

  it('ends disposal cleanup when every cancellation observer starts another tween', async () => {
    const hosted = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const { animator } = hosted;
    const tween = { from: 0, to: 1, ms: 100, onTick: () => {} };
    let starts = 0;
    let cancels = 0;
    animator.watch((event) => {
      if (event.type === 'start') starts++;
      if (event.type === 'cancel') {
        cancels++;
        animator.tween(tween);
      }
    });
    animator.tween(tween);
    hosted.dispose();
    await Promise.resolve();
    expect(animator.isActive()).toBe(false);
    expect(starts).toBe(2);
    expect(cancels).toBe(2);
  });

  it('clears what a replacement started by a cancel watcher during dispose paints', async () => {
    const hosted = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const { animator } = hosted;
    let restarted = false;
    animator.watch((e) => {
      if (e.type !== 'cancel' || restarted) return;
      restarted = true;
      tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100 });
      animator.trimOverrides.target('n', 'end').commit(0.5);
    });
    tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [1, 0, 0, 1], to: [0, 0, 1, 1], ms: 100 });
    hosted.dispose();
    expect(restarted).toBe(true);
    await Promise.resolve();
    expect(animator.isActive()).toBe(false);
    expect(animator.colorOverrides.has('n')).toBe(false);
    expect(animator.trimOverrides.has('n')).toBe(false);
  });
});

it('cleans up foreign override motion and work started by a trim subscriber before disposal returns', () => {
  const first = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
  const second = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
  const registry = first.animator.trimOverrides;
  const target = registry.target('foreign', 'end');
  second.animator.spring({ target, to: 0.5 });
  registry.set('seed', { end: 0.5 });
  const unsubscribe = registry.subscribe(() => {
    if (registry.has('seed')) return;
    registry.set('seed', { end: 0.75 });
    first.animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
  });
  first.dispose();
  expect(first.animator.isActive()).toBe(false);
  expect(second.animator.isActive()).toBe(false);
  expect(registry.has('seed')).toBe(false);
  unsubscribe();
});
