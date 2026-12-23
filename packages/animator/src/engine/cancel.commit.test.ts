import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

function setup() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {}, cancelFrame: () => {} });
  let v = 0;
  const target = createTarget<number>({ get: () => v, set: (n) => { v = n; }, show: () => {} });
  return {
    animator: h.animator, target, stored: () => v,
    tick: (t: number) => { now = t; h.tick(t); },
  };
}

describe('canceling one animation with `commit: false`', () => {
  it('drops what a tween had left and leaves the target\'s others going', () => {
    const { animator, target, stored, tick } = setup();
    animator.tween({ target, to: 100, ms: 100, easing: 'linear' });
    const second = animator.tween({ target, to: 200, ms: 100, easing: 'linear', interrupt: false });
    tick(0);
    tick(50);
    expect(target.read()).toBeCloseTo(100);
    second.cancel({ commit: false });
    expect(stored()).toBe(200);
    expect(target.read()).toBeCloseTo(150);
    tick(100);
    expect(target.read()).toBe(200);
    expect(target.active).toBe(false);
  });

  it('leaves the committed value alone for each kind, where a plain cancel moves it', () => {
    for (const [commit, moved] of [[true, true], [false, false]] as const) {
      for (const kind of ['spring', 'hold', 'stagger', 'timeline', 'loop'] as const) {
        const { animator, target, stored, tick } = setup();
        const tween = () => animator.tween({ target, to: 100, ms: 100 });
        const handle = kind === 'spring' ? animator.spring({ target, to: 100 })
          : kind === 'hold' ? animator.hold({ target, value: 40 })
            : kind === 'stagger' ? animator.stagger([1], 0, tween)
              : kind === 'loop' ? animator.loop(tween)
                : animator.timeline({ tracks: [{ kind: 'sampled', target, keys: [{ t: 0, value: 10 }, { t: 100, value: 60 }] } as never] });
        tick(0);
        tick(50);
        const committed = stored();
        animator.cancel(handle, { commit });
        expect([kind, stored() !== committed]).toEqual([kind, moved]);
        expect(target.active).toBe(false);
      }
    }
  });
});
