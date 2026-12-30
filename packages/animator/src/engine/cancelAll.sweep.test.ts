import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget, stateOf } from '../target';
import { createTargetTable } from '../targetTable';
import type { Lanes } from './lanes';

/** The slots whose last voice has left and that no frame or sweep has let go of yet: a stand-in
 *  for the lanes' own private list. */
const parked = new Set<unknown>();
let lanes: Lanes;

vi.mock('./lanes', async (importOriginal) => {
  const real = await importOriginal<typeof import('./lanes')>();
  return {
    ...real,
    createLanes: (...args: Parameters<typeof real.createLanes>) => {
      const created = lanes = real.createLanes(...args);
      return {
        ...created,
        leave(s: Parameters<typeof lanes.leave>[0]) { created.leave(s); if (s.refs === 0) parked.add(s); },
        frame(t: number) { created.frame(t); parked.clear(); },
        sweep() { created.sweep(); parked.clear(); },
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

it('sweeps empty table lanes and preserves targets under idle holds after completion', () => {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const table = createTargetTable({ axes: 1 });
  table.add([0]);
  const row = table.target(0);
  let value = 0;
  const held = createTarget({ get: () => value, set: (v: number) => { value = v; } });
  h.animator.hold({ target: held, value: 70 });
  h.animator.tween({ target: row, from: [5], to: [10], ms: 100 });
  h.animator.tween({ target: held, from: 30, to: 10, ms: 100 });
  h.tick(0);
  expect(lanes.columns(stateOf(row).row!.table)).not.toBeNull();
  now = 100;
  h.tick(now);
  expect(lanes.columns(stateOf(row).row!.table)).toBeNull();
  expect(parked.size).toBe(0);
  expect(held.read()).toBeCloseTo(70, 8);
  expect(stateOf(held).slot).toBeNull();
});
