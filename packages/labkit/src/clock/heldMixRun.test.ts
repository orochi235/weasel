import { kit, type Mix, mix, patch, sum, type Transport } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { heldMixRun } from './heldMix';
import { type ClockCapability, createTrialClock } from './trialClock';

interface Pose {
  x: number;
}
type PoseMix = Mix<string, Pose>;

/** A spring stepped once a frame by the frame's gap, so its pose depends on every step it took. */
const spring = patch<string, Pose, { x: number; v: number }>(
  2000,
  (_phase, _subject, { state }) => ({ x: state.x }),
  {
    writes: ['x'],
    state: () => ({ x: 0, v: 0 }),
    step: (s, dt) => {
      s.v += (100 - s.x) * dt * 1e-5 - s.v * dt * 1e-3;
      s.x += s.v * dt;
    },
  },
);

/** A stepped, forward-only clock with a spring on its mix, and the transport of the run opened last. */
function springing(spec: ClockCapability) {
  const opened: { transport?: Transport } = {};
  const declared: ClockCapability = {
    ...spec,
    seekable: false,
    step: 10,
    mix: (transport) => {
      opened.transport = transport;
      const m = mix<string, Pose>(kit<Pose>({ x: sum() }), { transport });
      m.cue({ patch: spring, loop: true });
      return m;
    },
  };
  /** The mix of a clock played to `at` with `subject` read at every frame. */
  const live = (at: number, subject = 'a'): PoseMix => {
    const handle = createTrialClock(declared);
    const m = handle.mix as PoseMix;
    handle.onFrame(() => m.probe(subject));
    handle.runTo(at);
    return m;
  };
  return { declared, opened, live };
}

describe('a held mix whose run never ends', () => {
  it('keeps no more history as it is held later, and reads a time from before it as a live run does', () => {
    const { declared, opened, live } = springing({ duration: 1000, loop: true });
    const { clock } = createTrialClock({ duration: 1000, loop: true });
    const view = heldMixRun(declared)?.view(clock) as PoseMix;
    const kept = () => (opened.transport?.now ?? Number.NaN) - (opened.transport?.horizon ?? 0);
    for (let at = 0; at <= 12_000; at += 250) {
      clock.seek(at);
      view.probe('a');
      expect(kept()).toBeLessThanOrEqual(2000);
    }
    for (const at of [12_000, 10_200, 300, 5000]) {
      clock.seek(at);
      const read = view.probe('a').x;
      expect(read).toBeCloseTo(live(at).probe('a').x, 8);
    }
    expect(kept()).toBeLessThanOrEqual(2000);
  });

  it('reaches back to the earliest view as another is held far later', () => {
    const { declared, opened, live } = springing({ duration: 1000, loop: true });
    const run = heldMixRun(declared);
    const [early, late] = [500, 9000].map((at) => {
      const { clock } = createTrialClock({ duration: 1000, loop: true }, { elapsed: at, rate: 0 });
      return run?.view(clock) as PoseMix;
    }) as [PoseMix, PoseMix];
    late.probe('a');
    const read = [early.probe('a').x, late.probe('a').x];
    const { transport } = opened;
    expect([early.probe('a').x, late.probe('a').x]).toEqual(read);
    expect(opened.transport).toBe(transport);
    expect(read[0]).toBeCloseTo(live(500).probe('a').x, 8);
    expect(read[1]).toBeCloseTo(live(9000).probe('a').x, 8);
  });
});
