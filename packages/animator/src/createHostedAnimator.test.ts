import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';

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
});
