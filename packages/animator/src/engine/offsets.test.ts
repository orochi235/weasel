import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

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
