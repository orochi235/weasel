import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createTargetTable } from '../targetTable';
import type { PhysicsHandle } from '../types';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

function box(start = 0) {
  let value = start;
  return createTarget({ get: () => value, set: (v: number) => { value = v; } });
}

describe('a target spring under a hold released while it runs', () => {
  it('animates to a destination set after the release', () => {
    const { animator, tick } = hosted();
    const target = box();
    const hold = animator.hold({ target, value: 70 });
    tick(0);
    const spring = animator.spring({ target, to: 50 }) as PhysicsHandle<number>;
    tick(16);
    tick(32);
    hold.release({ commit: true });
    tick(48);
    const before = target.read();
    spring.setTarget(90);
    tick(64);
    const after = target.read();
    expect(after).toBeGreaterThan(before - 1);
    expect(after).toBeLessThan(before + 0.5 * (90 - before));
    for (let t = 80; t < 5000; t += 16) tick(t);
    expect(target.read()).toBeCloseTo(90, 1);
  });
});

describe('a target spring retargeted while an offset waits beside a hold', () => {
  it('keeps that offset showing on top of the hold', () => {
    const { animator, tick } = hosted();
    const target = box(10);
    animator.hold({ target, value: 70 });
    tick(0);
    const spring = animator.spring({ target, to: 50 }) as PhysicsHandle<number>;
    const tween = animator.tween({ target, from: 30, to: 0, ms: 100, easing: (u) => u });
    tick(1);
    tick(51);
    tween.cancel();
    tick(52);
    const before = target.read();
    expect(Math.abs(before - 70)).toBeGreaterThan(5);
    spring.setTarget(20);
    tick(53);
    expect(target.read()).toBeCloseTo(before, 0);
  });
});

describe.each(['a target', "a table's row"])('a spring that interrupts what moves %s under a hold', (kind) => {
  /** What shows over the frame before and the frame after a spring to the same place takes `first` over. */
  function speeds(weight: number, first: 'spring' | 'tween') {
    const { animator, tick } = hosted();
    const table = createTargetTable({ axes: 1, set: () => {} });
    table.add([0]);
    let value = [0];
    const target = kind === 'a target'
      ? createTarget({ get: () => value, set: (v: number[]) => { value = [...v]; } }) : table.target(0);
    const read = () => (target.read() as ArrayLike<number>)[0]!;
    animator.hold({ target: target as never, value: [0], weight });
    tick(0);
    if (first === 'spring') animator.spring({ target: target as never, to: [100], cancelKey: 'k' });
    else animator.tween({ target: target as never, to: [100], ms: 200, easing: (u) => u, cancelKey: 'k' });
    for (let t = 1; t <= 60; t++) tick(t);
    const at = [read()];
    tick(61);
    at.push(read());
    animator.spring({ target: target as never, to: [100], cancelKey: 'k' });
    tick(62);
    at.push(read());
    return { before: at[1]! - at[0]!, after: at[2]! - at[1]! };
  }

  it.each(['spring', 'tween'] as const)('starts from none of the velocity a full hold covers of a %s', (first) => {
    const { before, after } = speeds(1, first);
    expect(before).toBeCloseTo(0, 6);
    expect(after).toBeCloseTo(0, 6);
  });

  it.each(['spring', 'tween'] as const)('starts from the share of the velocity a partial hold shows of a %s', (first) => {
    const { before, after } = speeds(0.75, first);
    expect(before).toBeGreaterThan(0.05);
    expect(after / before).toBeGreaterThan(0.8);
    expect(after / before).toBeLessThan(1.25);
  });
});
