import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import { createTarget } from './target';
import type { AnimationHandle } from './types';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const at = (t: number): void => { now = t; hosted.tick(t); };
  return { animator: hosted.animator, at };
}

describe("a loop pass's next", () => {
  it('does nothing once the loop has moved past its pass', () => {
    const { animator, at } = setup();
    const ticks = new Map<number, number>();
    const skips: (() => void)[] = [];
    const loop = animator.loop((i, next) => {
      skips[i] = next;
      const ms = i === 0 ? 100 : 1000;
      return animator.tween({ from: 0, to: 1, ms, onTick: () => { ticks.set(i, (ticks.get(i) ?? 0) + 1); }, onDone: next });
    });
    at(0);
    skips[0]!();
    at(16);
    // Pass 0 completes and calls its next again: the loop is on pass 1 and stays there.
    for (const t of [32, 64, 96, 116]) at(t);
    expect(ticks.has(2)).toBe(false);
    loop.cancel();
    const seen = new Map(ticks);
    at(200);
    at(300);
    expect(ticks).toEqual(seen);
    expect(animator.isActive()).toBe(false);
  });

  it('acts only once from the latest pass', () => {
    const { animator, at } = setup();
    const passes: number[] = [];
    let twice: (() => void) | null = null;
    const loop = animator.loop((i, next) => {
      passes.push(i);
      if (i === 0) twice = next;
      return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    });
    at(0);
    twice!();
    twice!();
    expect(passes).toEqual([0, 1]);
    loop.cancel();
  });
});

describe('a loop canceled while a pass is starting', () => {
  it.each([0, 1])('cancels pass %i, which the factory then returns', (cancelAt) => {
    const { animator, at } = setup();
    let committed = 0;
    const target = createTarget<number>({ get: () => committed, set: (v) => { committed = v; } });
    let loop: AnimationHandle | null = null;
    const stop = animator.watch((e) => {
      if (e.type !== 'start' || e.animation.kind !== 'tween' || e.animation.label !== `pass ${cancelAt}`) return;
      // Pass 0 starts before `loop` returns its handle, so its listener cancels by key.
      if (cancelAt === 0) animator.cancelKey('looping');
      else loop!.cancel({ commit: false });
    });
    loop = animator.loop((i, next) => animator.tween({
      target, to: 10, ms: 100, label: `pass ${i}`, onDone: next, ...(cancelAt === 1 && i === 0 ? { ms: 10 } : {}),
    }), { count: 3, cancelKey: 'looping' });
    for (const t of [0, 16, 32, 48]) at(t);
    stop();
    expect(animator.isActive()).toBe(false);
    const shown = target.read();
    at(64);
    at(200);
    expect(target.read()).toBe(shown);
  });
});

describe('a loop whose pass leads back to it', () => {
  it('throws for a pass that is the loop itself, and ends the loop', () => {
    const { animator, at } = setup();
    let self: AnimationHandle | null = null;
    self = animator.loop((i, next) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 10, onTick: () => {}, onDone: next })
      : self!));
    const errors: unknown[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(...args); });
    for (const t of [0, 16, 32, 48]) {
      try { at(t); } catch (e) { errors.push(e); }
    }
    error.mockRestore();
    expect(errors.map(String).join(' ')).toMatch(/loop itself/);
    expect(animator.isActive()).toBe(false);
  });

  it('throws for two loops whose passes are each other', () => {
    const { animator, at } = setup();
    let a: AnimationHandle | null = null;
    let b: AnimationHandle | null = null;
    a = animator.loop((i, next) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 10, onTick: () => {}, onDone: next })
      : b!));
    b = animator.loop(() => a!);
    const errors: unknown[] = [];
    const error = vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(...args); });
    for (const t of [0, 16, 32, 48]) {
      try { at(t); } catch (e) { errors.push(e); }
    }
    error.mockRestore();
    expect(errors.map(String).join(' ')).toMatch(/loop itself/);
    expect(() => { a!.pause(); b!.pause(); a!.setTimeScale(2); }).not.toThrow();
    a!.cancel();
    b!.cancel();
    expect(animator.isActive()).toBe(false);
  });
});

describe('a loop that skipped a pass', () => {
  it('stops the skipped pass with the loop when canceled', () => {
    const { animator, at } = setup();
    const ticks = new Map<number, number>();
    const skips: (() => void)[] = [];
    const loop = animator.loop((i, next) => {
      skips[i] = next;
      return animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => { ticks.set(i, (ticks.get(i) ?? 0) + 1); }, onDone: next });
    });
    at(0);
    at(16);
    skips[0]!();
    at(32);
    loop.cancel();
    const seen = new Map(ticks);
    at(48);
    at(64);
    expect(ticks).toEqual(seen);
    expect(animator.isActive()).toBe(false);
  });

  it('pauses the skipped pass with the loop', () => {
    const { animator, at } = setup();
    let skipped = -1;
    const skips: (() => void)[] = [];
    const loop = animator.loop((i, next) => {
      skips[i] = next;
      return animator.tween({ from: 0, to: 1, ms: 1000, easing: 'linear', onTick: (v) => { if (i === 0) skipped = v; }, onDone: next });
    });
    at(0);
    skips[0]!();
    at(100);
    loop.pause();
    const seen = skipped;
    expect(seen).toBeGreaterThan(0);
    at(200);
    at(300);
    expect(skipped).toBeCloseTo(seen, 9);
    loop.cancel();
  });

  it('cancels a pass whose factory advanced the loop before returning, with the loop', () => {
    const { animator, at } = setup();
    let early = 0;
    const loop = animator.loop((i, next) => {
      if (i === 0) {
        const first = animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => { early += 1; } });
        next();
        return first;
      }
      return animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => {}, onDone: next });
    });
    at(0);
    at(16);
    loop.cancel();
    const seen = early;
    at(32);
    expect(early).toBe(seen);
    expect(animator.isActive()).toBe(false);
  });
});

describe('a loop whose passes skip themselves at once', () => {
  it('runs a long run of them without nesting a call per pass', () => {
    const { animator, at } = setup();
    let factories = 0;
    const done = vi.fn();
    animator.loop((i, next) => {
      factories += 1;
      if (i < 5000) next();
      return animator.tween({ from: 0, to: 1, ms: 0, onTick: () => {}, ...(i === 5000 ? { onDone: next } : {}) });
    }, { count: 5001, onDone: done });
    expect(factories).toBe(5001);
    at(0);
    at(16);
    expect(done).toHaveBeenCalledTimes(1);
    expect(animator.isActive()).toBe(false);
  });
});

describe('a loop canceled from inside its factory by another animator', () => {
  it('refuses the other animator\'s handle without canceling it', () => {
    const { animator } = setup();
    const other = createHostedAnimator({ now: () => 0, requestFrame: () => {} }).animator;
    const stop = other.watch((e) => {
      if (e.type === 'start' && e.animation.kind === 'tween') animator.cancelKey('looping');
    });
    let foreign: AnimationHandle | null = null;
    expect(() => animator.loop(() => (foreign = other.tween({ from: 0, to: 1, ms: 100, onTick: () => {} })), { cancelKey: 'looping' }))
      .toThrow(/another animator/);
    stop();
    expect(other.isActive()).toBe(true);
    foreign!.cancel();
  });
});
