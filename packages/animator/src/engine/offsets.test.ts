import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createTargetTable } from '../targetTable';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe("a target's axes", () => {
  it('refuse a sparse array, whose holes are not finite numbers', () => {
    const { animator } = hosted();
    let value = [0, 0];
    const target = createTarget({ get: () => value, set: (v: number[]) => { value = v; } });
    expect(() => animator.tween({ target, to: new Array<number>(2), ms: 100 })).toThrow(/finite/);
    expect(value).toEqual([0, 0]);
  });
});

describe("a table's show", () => {
  it('keeps showing a row tween it starts as the last one before it ends', () => {
    const { animator, tick } = hosted();
    let ended = false;
    let next = false;
    let shows = 0;
    const table = createTargetTable({
      axes: 1,
      show: () => {
        shows += 1;
        if (!ended || next) return;
        next = true;
        animator.tween({ target: table.target(0), to: [110], ms: 100, easing: (u) => u });
      },
    });
    table.add([0]);
    animator.tween({ target: table.target(0), to: [10], ms: 50, onDone: () => { ended = true; } });
    for (let t = 0; t <= 64; t += 16) tick(t);
    expect(next).toBe(true);
    shows = 0;
    tick(80);
    tick(114);
    expect(shows).toBe(2);
    expect(table.shown[0]).toBeGreaterThan(10);
    expect(table.shown[0]).toBeLessThan(110);
  });
});
