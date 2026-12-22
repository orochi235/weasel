import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import type { PhysicsHandle } from '../types';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

function box(start = 0, set?: (v: number) => void) {
  let value = start;
  const target = createTarget({ get: () => value, set: (v: number) => { value = v; set?.(v); } });
  return { target, value: () => value };
}

describe('a quiet target coast stilled while paused', () => {
  it('waits for its resume to finish', () => {
    const { animator, tick } = hosted();
    const b = box();
    let done = 0;
    const h = animator.physics({ target: b.target, to: null, velocity: 100, onDone: () => { done += 1; } }) as PhysicsHandle<number>;
    tick(0);
    tick(16);
    h.pause();
    h.setVelocity(0);
    for (let t = 32; t < 200; t += 16) tick(t);
    expect(done).toBe(0);
    expect(animator.isActive()).toBe(true);
    h.resume();
    for (let t = 200; t < 400; t += 16) tick(t);
    expect(done).toBe(1);
  });
});

describe('a target coast that replaces a moving coast under its key', () => {
  it('runs on at the velocity it took over', () => {
    const { animator, tick } = hosted();
    const b = box();
    animator.physics({ target: b.target, to: null, velocity: 200, cancelKey: 'k' });
    tick(0);
    tick(16);
    tick(32);
    let done = 0;
    animator.physics({ target: b.target, to: null, cancelKey: 'k', onDone: () => { done += 1; } });
    tick(48);
    const at = b.target.read();
    tick(64);
    expect(done).toBe(0);
    expect(b.target.read()).toBeGreaterThan(at);
  });
});

describe('a target coast whose onTick lets it go to coast every frame', () => {
  it('still finishes once it comes to rest', () => {
    const { animator, tick } = hosted();
    const b = box();
    let done = 0;
    const h: PhysicsHandle<number> = animator.physics({
      target: b.target, to: null, velocity: 50, onTick: () => h.setTarget(null), onDone: () => { done += 1; },
    }) as PhysicsHandle<number>;
    for (let t = 0; t < 10_000; t += 16) tick(t);
    expect(done).toBe(1);
  });
});

describe('a target spring let go to coast where the setter cancels it', () => {
  it('leaves the target where it showed', () => {
    const { animator, tick } = hosted();
    let h: PhysicsHandle<number> | null = null;
    let cancels = false;
    const b = box(0, () => { if (cancels) { cancels = false; h?.cancel(); } });
    h = animator.spring({ target: b.target, to: 100 }) as PhysicsHandle<number>;
    tick(0);
    tick(16);
    tick(32);
    const shown = b.target.read();
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(100);
    cancels = true;
    h.setTarget(null);
    expect(b.value()).toBeCloseTo(shown, 6);
  });
});

describe('a target spring under a full hold let go to coast', () => {
  it('leaves the hold standing still', () => {
    const { animator, tick } = hosted();
    const b = box();
    animator.hold({ target: b.target, value: 70 });
    tick(0);
    const h = animator.spring({ target: b.target, to: 100 }) as PhysicsHandle<number>;
    tick(16);
    tick(32);
    expect(b.target.read()).toBeCloseTo(70, 6);
    h.setTarget(null);
    for (let t = 48; t < 500; t += 16) tick(t);
    expect(b.target.read()).toBeCloseTo(70, 6);
  });
});

describe('a target spring whose setter rounds its destination', () => {
  it('starts and is steered from what the target shows', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = Math.round(v); } });
    const h = animator.spring({ target, to: 10.4 }) as PhysicsHandle<number>;
    expect(target.read()).toBeCloseTo(0, 9);
    tick(0);
    tick(16);
    const before = target.read();
    h.setTarget(20.4);
    expect(target.read()).toBeCloseTo(before, 9);
  });
});
