import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

/** The slots whose last voice has left and that no frame or sweep has let go of yet: a stand-in
 *  for the lanes' own private list. */
const parked = new Set<unknown>();

vi.mock('./lanes', async (importOriginal) => {
  const real = await importOriginal<typeof import('./lanes')>();
  return {
    ...real,
    createLanes: (...args: Parameters<typeof real.createLanes>) => {
      const lanes = real.createLanes(...args);
      return {
        ...lanes,
        leave(s: Parameters<typeof lanes.leave>[0]) { lanes.leave(s); if (s.refs === 0) parked.add(s); },
        frame(t: number) { lanes.frame(t); parked.clear(); },
        sweep() { lanes.sweep(); parked.clear(); },
      };
    },
  };
});

describe('cancelAll before the next frame', () => {
  it('lets go of the slots its cancels left, though no frame comes', () => {
    let now = 0;
    const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    for (let i = 0; i < 5; i++) {
      let value = 0;
      const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
      h.animator.tween({ target, from: 0, to: 10, ms: 100 });
      h.animator.cancelAll();
      now += 1;
    }
    expect(parked.size).toBe(0);
  });
});

it('sweeps departed slots when the last animation completes', () => {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  let value = 0;
  const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
  h.animator.tween({ target, to: 10, ms: 100 });
  now = 100;
  h.tick(now);
  expect(h.animator.isActive()).toBe(false);
  expect(parked.size).toBe(0);
});
