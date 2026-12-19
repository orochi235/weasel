import { kit, type Mix, mix, patch, sum } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { createClock } from './clock';

interface Pose {
  x: number;
}
const K = kit<Pose>({ x: sum() });
const part = 'part';
/** x climbs from 0 to 100 over one second. */
const climb = patch<string, Pose>(1000, (phase) => ({ x: phase * 100 }), {
  writes: ['x'],
});

function trial(start?: { elapsed: number; rate: number }, keep?: number) {
  let made: Mix<string, Pose> | undefined;
  const handle = createClock(
    { duration: 2000, rate: 1, keep, mix: (transport) => (made = mix<string, Pose>(K, { transport })) },
    start,
  );
  const m = made!;
  handle.clock.sync(0);
  return { ...handle, m, x: () => m.probe(part).x };
}

it('keeps a backward rate through the sync that only records the time, as a clock with no mix does', () => {
  const h = createClock({ duration: 1000, rate: -1, mix: (transport) => mix<string, Pose>(K, { transport }) });
  h.clock.sync(0);
  expect(h.clock.rate).toBe(-1);
  h.clock.seek(500);
  h.clock.sync(100);
  expect(h.clock.elapsed).toBe(400);
});

describe('a trial clock with a mix', () => {
  it('keeps the mix at the clock as it plays', () => {
    const { clock, m, x } = trial();
    m.cue({ patch: climb, loop: false });
    clock.sync(400);
    expect(m.now).toBe(400);
    expect(x()).toBeCloseTo(40);
  });

  it('seeks the mix back with the clock, and plays a later cue again going forward', () => {
    const { clock, m, x } = trial();
    clock.sync(500);
    m.cue({ patch: climb, loop: false });
    clock.sync(800);
    expect(x()).toBeCloseTo(30);

    clock.rate = 0;
    clock.seek(200);
    clock.sync(816);
    expect(m.now).toBe(200);
    expect(x()).toBe(0);

    clock.seek(700);
    clock.sync(832);
    expect(x()).toBeCloseTo(20);
  });

  it('plays the mix backward on a negative rate', () => {
    const { clock, m, x } = trial();
    m.cue({ patch: climb, loop: false });
    clock.sync(600);
    clock.rate = -1;
    clock.sync(800);
    expect(m.now).toBe(400);
    expect(x()).toBeCloseTo(40);
  });

  it('takes the mix back to 0 on reset', () => {
    const { clock, m, reset } = trial();
    clock.sync(600);
    reset();
    clock.sync(616);
    expect(clock.elapsed).toBe(16);
    expect(m.now).toBe(16);
  });

  it('opens a reopened trial with the mix at the clock', () => {
    const { m } = trial({ elapsed: 300, rate: 0 });
    expect(m.now).toBe(300);
  });
});

describe('the history a clock with a mix keeps', () => {
  it('stops at the end of a run a long frame overshoots, and seeks back over the whole run', () => {
    const { clock, m } = trial();
    clock.sync(1e7);
    expect(clock.elapsed).toBe(2000);
    expect(clock.rate).toBe(0);
    expect(m.now).toBe(2000);
    clock.seek(0);
    clock.sync(1e7 + 16);
    expect(clock.elapsed).toBe(0);
    expect(m.now).toBe(0);
  });

  it('lands a seek back past `keep` on the earliest time kept', () => {
    const { clock, m } = trial(undefined, 500);
    clock.sync(1500);
    clock.rate = 0;
    clock.seek(0);
    expect(clock.elapsed).toBeGreaterThanOrEqual(1000);
    expect(clock.elapsed).toBeLessThan(1500);
    expect(m.now).toBe(clock.elapsed);
  });

  it('lands a seek back exactly where a patch stepped by the frame stood, with a copy a frame', () => {
    const spring = patch<string, Pose, { x: number; v: number }>(2000, (_p, _s, { state }) => ({ x: state.x }), {
      writes: ['x'],
      state: () => ({ x: 0, v: 0 }),
      step: (s, dt) => {
        s.v += (100 - s.x) * dt * 1e-5 - s.v * dt * 1e-3;
        s.x += s.v * dt;
      },
    });
    const offBy = (keepEvery?: number): number => {
      let m: Mix<string, Pose> | undefined;
      const { clock } = createClock({
        duration: 2000,
        rate: 1,
        ...(keepEvery ? { keepEvery } : {}),
        mix: (transport) => (m = mix<string, Pose>(K, { transport })),
      });
      m!.cue({ patch: spring, loop: true });
      let stood = 0;
      for (let t = 0; t <= 1000; t += 10) {
        clock.sync(t);
        const { x } = m!.probe(part);
        if (t === 590) stood = x;
      }
      clock.seek(590);
      return Math.abs(m!.probe(part).x - stood);
    };
    expect(offBy()).toBeGreaterThan(0.01);
    expect(offBy(5)).toBeLessThan(1e-9);
  });

  it('refuses a `keepEvery` that is not positive and finite', () => {
    for (const keepEvery of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(() => createClock({ duration: 100, keepEvery })).toThrow(RangeError);
  });

  it('refuses a `keep` that is not positive', () => {
    for (const keep of [0, -1, Number.NaN])
      expect(() =>
        createClock({ duration: 100, keep, mix: (transport) => mix<string, Pose>(K, { transport }) }),
      ).toThrow(RangeError);
  });
});

describe('a clock with a mix started over past the history it keeps', () => {
  /** A 10 s run keeping its last second, whose mix climbs x from where it opens; played to its end. */
  function playedThrough(start?: number | 'end') {
    const made: Mix<string, Pose>[] = [];
    const handle = createClock({
      duration: 10_000,
      rate: 1,
      keep: 1000,
      start,
      mix: (transport) => {
        const m = mix<string, Pose>(K, { transport });
        m.cue({ patch: climb, loop: false });
        made.push(m);
        return m;
      },
    });
    for (let t = 0; t <= 10_100; t += 100) handle.clock.sync(t);
    return { handle, clock: handle.clock, made, x: () => made.at(-1)!.probe(part).x };
  }

  it('opens a new mix where the run opens, and plays it with the clock', () => {
    const { handle, clock, made, x } = playedThrough();
    let heard = 0;
    clock.subscribe(() => heard++);
    handle.reset();
    expect(made).toHaveLength(2);
    expect(handle.mix).toBe(made[1]);
    expect(heard).toBe(1);
    expect(clock.elapsed).toBe(0);
    // The run ended, so the clock slept: its next sync only records the time.
    clock.sync(10_200);
    expect(clock.elapsed).toBe(0);
    clock.sync(10_500);
    expect(clock.elapsed).toBe(300);
    expect(made[1]!.now).toBe(300);
    expect(x()).toBeCloseTo(30);
  });

  it('opens the new mix partway where the run opens partway', () => {
    const { handle, clock, made } = playedThrough(400);
    handle.reset();
    expect([clock.elapsed, made.at(-1)!.now]).toEqual([400, 400]);
  });

  it('keeps the mix while its history reaches where the run opens', () => {
    const { handle, made } = playedThrough('end');
    handle.reset();
    expect(made).toHaveLength(1);
    expect(handle.clock.elapsed).toBe(10_000);
  });

  it('restarts at 0 a run that opens at its end', () => {
    const { handle, clock, made } = playedThrough('end');
    handle.restart();
    expect(clock.elapsed).toBe(0);
    expect(handle.mix).toBe(made[1]);
  });
});
