import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

const linear = (u: number): number => u;

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe('a hold that throws as it opens', () => {
  it('throws a throwing weight to the caller, as it does a throwing value', () => {
    const a = hosted();
    const target = createTarget<number>({ get: () => 0, set: () => {} });
    expect(() => a.animator.hold({ target, value: 5, weight: () => { throw new Error('weight'); }, cancelKey: 'k' }))
      .toThrow('weight');
    expect(a.animator.isActive('k')).toBe(false);
    expect(target.active).toBe(false);
  });

  it('lets go of its target when its first fold throws', () => {
    const a = hosted();
    let fail = false;
    const target = createTarget<number>({ get: () => { if (fail) throw new Error('get'); return 0; }, set: () => {} });
    fail = true;
    expect(() => a.animator.hold({ target, value: 5 })).toThrow('get');
    fail = false;
    expect(target.active).toBe(false);
    a.tick(16);
    expect(target.read()).toBe(0);
  });
});

describe('a hold whose value throws as a frame reads it', () => {
  it('weighs nothing on that same frame', () => {
    const a = hosted();
    let v = 0;
    const target = createTarget<number>({ get: () => v, set: (n) => { v = n; } });
    let fail = false;
    a.animator.hold({ target, value: () => { if (fail) throw new Error('value'); return 5; }, cancelKey: 'k' });
    a.tick(16);
    expect(target.read()).toBe(5);
    fail = true;
    a.tick(32);
    expect(target.read()).toBe(0);
  });

  it('weighs nothing from the touch that read it', () => {
    const a = hosted();
    const target = createTarget<number>({ get: () => 0, set: () => {} });
    let fail = false;
    const h = a.animator.hold({ target, value: () => { if (fail) throw new Error('value'); return 5; } });
    a.tick(16);
    fail = true;
    h.touch();
    expect(target.read()).toBe(0);
  });
});
