import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createHoldStore } from './holdStore';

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

describe('releasing the last hold on a target whose setter throws', () => {
  it('still takes up what waited beside the hold', () => {
    const a = hosted();
    let v = 0;
    let failOnce = false;
    const target = createTarget<number>({
      get: () => v,
      set: (n) => { if (failOnce) { failOnce = false; throw new Error('set'); } v = n; },
    });
    const h = a.animator.hold({ target, value: 50 });
    a.tick(0);
    const tw = a.animator.tween({ target, from: 8, to: 0, ms: 1000, easing: linear });
    a.tick(0);
    tw.cancel();
    failOnce = true;
    expect(() => h.release()).toThrow('set');
    // The 8 the canceled tween left beside the hold is committed, not left waiting on a target nothing holds.
    expect(v).toBe(8);
    a.animator.tween({ target, to: 8, ms: 1000, easing: linear });
    a.tick(16);
    expect(target.read()).toBeCloseTo(8, 9);
  });
});

describe('releasing a hold with a commit under holds that nearly cover the target', () => {
  it('moves the committed value at most 100 times as far as the holds would', () => {
    const a = hosted();
    let v = 0;
    const target = createTarget<number>({ get: () => v, set: (n) => { v = n; } });
    a.animator.hold({ target, value: 0, weight: 0.999 });
    const b = a.animator.hold({ target, value: 10, weight: 1 });
    a.tick(0);
    b.release();
    expect(Math.abs(v)).toBeLessThan(100);
  });

  it('moves it continuously as the rest nears full cover', () => {
    const moved = (w: number): number => {
      const a = hosted();
      let v = 0;
      const target = createTarget<number>({ get: () => v, set: (n) => { v = n; } });
      a.animator.hold({ target, value: 0, weight: w });
      a.animator.hold({ target, value: 10, weight: 1 }).release();
      return v;
    };
    expect(Math.abs(moved(1 - 2e-9) - moved(1))).toBeLessThan(0.01);
  });
});

describe('a hold store', () => {
  it('drops the pooled layers its holds leave empty', () => {
    const store = createHoldStore(1, 4, (_, out, at) => { out[at] = 0; });
    const peak = Array.from({ length: 20 }, () => {
      const l = store.free(0);
      store.join(l, 0, { weight: () => 1, value: (out, at) => { out[at] = 5; } });
      return l;
    });
    for (const l of peak) store.part(l, 0);
    expect(peak).not.toContain(store.free(0));
  });

  it('keeps a pooled layer that still holds a row', () => {
    const store = createHoldStore(1, 4, (_, out, at) => { out[at] = 0; });
    const l = store.free(0);
    store.join(l, 0);
    store.join(l, 1);
    store.part(l, 0);
    expect(store.free(0)).toBe(l);
  });
});
