import { kit, type Mix, mix, patch, sum, transport as createTransport } from '@msb235/blits';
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

  it('reports the earliest time it can go back to, and restarts from one its history does not reach', () => {
    const handle = createClock({ duration: 2000, rate: 1, keep: 500, mix: (transport) => mix<string, Pose>(K, { transport }) });
    const { clock } = handle;
    clock.sync(0);
    expect(clock.horizon).toBe(0);
    clock.sync(1500);
    expect(clock.horizon).toBe(1000);
    handle.restart(-1, 700);
    expect([clock.elapsed, clock.rate, handle.mix?.now]).toEqual([700, -1, 700]);
    clock.rate = 0;
    clock.seek(200);
    expect(clock.elapsed).toBe(200);
    expect(() => handle.restart(1, Number.NaN)).toThrow(RangeError);
  });

  it('tells subscribers when playing backward stops it at the earliest time its history keeps', () => {
    const { clock } = trial(undefined, 500);
    let t = 0;
    while (t < 1500) clock.sync((t += 16));
    clock.rate = -1;
    const rates: number[] = [];
    clock.subscribe(() => rates.push(clock.rate));
    for (let i = 0; i < 100 && clock.rate !== 0; i++) clock.sync((t += 16));
    expect(clock.rate).toBe(0);
    expect(clock.elapsed).toBeGreaterThan(0);
    expect(rates).toEqual([0]);
  });

  it('pauses at once though a host read its mix as inert', () => {
    const { clock, m } = trial();
    clock.sync(16);
    clock.sync(100);
    expect(m.inert).toBe(true);
    clock.rate = 0;
    clock.sync(116);
    expect(clock.elapsed).toBe(100);
  });

  it('changes speed at once though a host read its mix as inert', () => {
    const { clock, m } = trial();
    clock.sync(16);
    clock.sync(100);
    expect(m.inert).toBe(true);
    clock.rate = 2;
    clock.sync(116);
    expect(clock.elapsed).toBe(132);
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

  it('has a subject first read late step through each frame it missed, with `catchUp` of `frames`', () => {
    const squares = patch<string, Pose, { x: number }>(2000, (_p, _s, { state }) => ({ x: state.x }), {
      writes: ['x'],
      state: () => ({ x: 0 }),
      step: (s, dt) => {
        s.x += dt * dt;
      },
    });
    const late = (catchUp?: 'frames'): number => {
      let m: Mix<string, Pose> | undefined;
      const { clock } = createClock({
        duration: 2000,
        rate: 1,
        ...(catchUp ? { catchUp } : {}),
        mix: (transport) => (m = mix<string, Pose>(K, { transport })),
      });
      m!.cue({ patch: squares, loop: true });
      for (let t = 0; t <= 1000; t += 10) clock.sync(t);
      return m!.probe(part).x;
    };
    expect(late('frames')).toBeCloseTo(100 * 10 * 10);
    expect(late()).toBeCloseTo(1000 * 1000);
  });

  it.each([true, false])('steps by the frame after a scrub ahead and back, read at every frame: %s', (every) => {
    const gaps: number[] = [];
    const stepped = patch<string, Pose, object>(2000, () => ({ x: 0 }), {
      writes: ['x'],
      state: () => ({}),
      step: (_s, dt) => gaps.push(dt),
    });
    let m: Mix<string, Pose> | undefined;
    const { clock } = createClock({
      duration: 2000,
      rate: 1,
      catchUp: 'frames',
      mix: (transport) => (m = mix<string, Pose>(K, { transport })),
    });
    m!.cue({ patch: stepped, loop: true });
    clock.sync(0);
    clock.seek(15);
    clock.seek(0);
    for (const t of [10, 20, 30]) {
      clock.sync(t);
      if (every) m!.probe(part);
    }
    m!.probe(part);
    expect(gaps).toEqual([10, 10, 10]);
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

describe('a clock with a mix whose run grows', () => {
  type Handle = ReturnType<typeof createClock>;
  const growths: [string, { duration: number; loop?: number }, (handle: Handle) => void][] = [
    ['a duration written', { duration: 3000 }, (h) => { h.clock.duration = 10_000; }],
    ['a loop written', { duration: 3000, loop: 1 }, (h) => { h.clock.loop = 4; }],
    ['a declaration', { duration: 3000 }, (h) => h.declare({ duration: 10_000, rate: 1 })],
    ['an override', { duration: 3000 }, (h) => h.override({ duration: 10_000 })],
  ];
  /** Opened over 3 s, grown by `grow` a second in, and played to its end, with x climbing from where it is cued. */
  function grown(spec: { duration: number; loop?: number }, grow: (handle: Handle) => void, keep?: number) {
    const made: Mix<string, Pose>[] = [];
    const handle = createClock({
      ...spec,
      rate: 1,
      ...(keep === undefined ? {} : { keep }),
      mix: (transport) => {
        const m = mix<string, Pose>(K, { transport });
        made.push(m);
        return m;
      },
    });
    handle.clock.sync(0);
    // Cued by the host rather than as the mix is made, so a mix made again would have lost it.
    made[0]!.cue({ patch: climb, loop: false });
    for (let t = 100; t <= 1000; t += 100) handle.clock.sync(t);
    grow(handle);
    for (let t = 1100; t <= 12_100; t += 100) handle.clock.sync(t);
    return { clock: handle.clock, made };
  }

  it.each(growths)('by %s seeks back to 0 from its end with its cues intact', (_name, spec, grow) => {
    const { clock, made } = grown(spec, grow);
    expect(clock.ended).toBe(true);
    expect(clock.elapsed).toBeGreaterThanOrEqual(10_000);
    expect(clock.horizon).toBe(0);
    clock.seek(400);
    expect(made).toHaveLength(1);
    expect(made[0]!.probe(part).x).toBeCloseTo(40);
    clock.seek(0);
    expect([clock.elapsed, made[0]!.now]).toEqual([0, 0]);
  });

  it('keeps a minute once made endless', () => {
    const { clock } = grown({ duration: 3000 }, (h) => { h.clock.duration = Number.POSITIVE_INFINITY; });
    expect(clock.elapsed).toBe(12_100);
    expect(clock.horizon).toBe(0);
  });

  it.each(growths)('by %s keeps no more than a declared `keep`', (_name, spec, grow) => {
    const { clock } = grown(spec, grow, 1000);
    expect(clock.horizon).toBeCloseTo(clock.elapsed - 1000);
  });

  it('keeps the longer history when its run is cut short and grows back', () => {
    const { clock, made } = grown({ duration: 10_000 }, (h) => {
      h.clock.duration = Number.POSITIVE_INFINITY;
      h.override({ duration: 2000 });
      h.override(null);
    });
    expect(made).toHaveLength(1);
    expect(clock.horizon).toBe(0);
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

describe('a clock with a mix whose span shrinks past the history it keeps', () => {
  type Change = 'duration' | 'loop' | 'declare' | 'override';
  /** Played to elapsed 9000 of a 10 s run in 100 ms frames, keeping its last second, or its last three for one that
   *  grew to 10 s after opening; paused there or left playing. The loop case runs two 5 s passes. */
  function played(change: Change, opts: { seekable: boolean; playing: boolean; grew: boolean }) {
    const made: Mix<string, Pose>[] = [];
    const pass = change === 'loop' ? 5000 : 10_000;
    const handle = createClock({
      duration: opts.grew ? (pass * 3) / 10 : pass,
      loop: change === 'loop' ? 2 : false,
      rate: 1,
      seekable: opts.seekable,
      keep: opts.grew ? 3000 : 1000,
      mix: (transport) => {
        const m = mix<string, Pose>(K, { transport });
        made.push(m);
        return m;
      },
    });
    if (opts.grew) handle.clock.duration = pass;
    for (let t = 0; t <= 9000; t += 100) handle.clock.sync(t);
    if (!opts.playing) handle.clock.rate = 0;
    return { handle, made };
  }
  const shrink = (handle: ReturnType<typeof createClock>, change: Change): void => {
    if (change === 'duration') handle.clock.duration = 5000;
    else if (change === 'loop') handle.clock.loop = 1;
    else if (change === 'declare') handle.declare({ duration: 5000, rate: 1 });
    else handle.override({ duration: 5000 });
  };
  /** Where each change leaves a seekable clock at 9000: a duration write keeps the phase, a loop write the time into
   *  the pass, and a declaration or override the time shown, clamped. One that is not seekable keeps 9000, clamped. */
  const seekableAt: Record<Change, number> = { duration: 4500, loop: 4000, declare: 5000, override: 5000 };

  const cases = (['duration', 'loop', 'declare', 'override'] as const).flatMap((change) =>
    [true, false].flatMap((seekable) =>
      [true, false].flatMap((playing) => [false, true].map((grew) => ({ change, seekable, playing, grew }))),
    ),
  );

  it.each(cases)('$change, seekable $seekable, playing $playing, grown $grew: stands inside the new run', (c) => {
    const { handle, made } = played(c.change, c);
    const { clock } = handle;
    expect(clock.elapsed).toBe(9000);
    // The history no longer reaches inside the run it shrinks to.
    expect(made[0]!.horizon).toBeGreaterThan(5000);
    const rate = clock.rate;
    let heard = 0;
    clock.subscribe(() => heard++);
    shrink(handle, c.change);
    const at = c.seekable ? seekableAt[c.change] : 5000;
    expect(clock.elapsed).toBe(at);
    expect(clock.rate).toBe(rate);
    expect(made).toHaveLength(2);
    expect(handle.mix).toBe(made[1]);
    expect(made[1]!.now).toBe(at);
    expect(heard).toBe(1);
    // It plays on from there, counting the next frame from the last.
    clock.sync(9100);
    expect(clock.elapsed).toBe(c.playing ? Math.min(at + 100, 5000) : at);
    expect(made[1]!.now).toBe(clock.elapsed);
  });

  it('keeps the mix where the history still reaches inside the new run', () => {
    const { handle, made } = played('declare', { seekable: true, playing: true, grew: false });
    handle.declare({ duration: 20_000, rate: 1 });
    expect(made).toHaveLength(1);
    expect(handle.clock.elapsed).toBe(9000);
  });

  it('carries a ramp under way onto the new mix', () => {
    const { handle } = played('duration', { seekable: true, playing: true, grew: false });
    handle.clock.ramp(2, 100);
    handle.clock.duration = 5000;
    expect(handle.clock.heading).toEqual({ to: 2, left: 100 });
  });
});

describe('ClockSpec.mix and the transport it is given', () => {
  it('throws for a mix on a transport of its own, though both stand at 0', () => {
    const foreign = (): Mix<string, Pose> => {
      const own = createTransport({});
      const m = mix<string, Pose>(K, { transport: own });
      own.sync(0);
      own.rebase();
      return m;
    };
    expect(() => createClock({ duration: 1000, mix: foreign })).toThrow('on the transport it is given');
    expect(() => createClock({ duration: 1000, mix: () => mix<string, Pose>(K) })).toThrow('on the transport it is given');
  });

  it('takes a mix that follows one on the transport it is given, which a blits mix need not be', () => {
    let inner: Mix<string, Pose> | undefined;
    const handle = createClock({
      duration: 1000,
      mix: (transport) => {
        inner = mix<string, Pose>(K, { transport });
        return {
          get now() {
            return inner!.now;
          },
        };
      },
    });
    handle.clock.seek(300);
    expect(handle.mix?.now).toBe(300);
  });

  it('opens at 0, or where it starts, however short a history it keeps', () => {
    for (const keep of [1e-6, 1e-300]) {
      for (const start of [0, 500]) {
        let made: Mix<string, Pose> | undefined;
        const handle = createClock({
          duration: 1000,
          keep,
          start,
          mix: (transport) => (made = mix<string, Pose>(K, { transport })),
        });
        expect(handle.clock.elapsed).toBe(start);
        expect(made!.now).toBe(start);
      }
    }
  });

  it('takes a mix on the transport it is given, and plays a cue made as it is made', () => {
    let made: Mix<string, Pose> | undefined;
    const handle = createClock({
      duration: 2000,
      rate: 1,
      mix: (transport) => {
        made = mix<string, Pose>(K, { transport });
        made.cue({ patch: climb, loop: false });
        return made;
      },
    });
    expect(handle.mix).toBe(made);
    handle.clock.sync(0);
    handle.clock.sync(400);
    expect(made!.now).toBe(400);
    expect(made!.probe(part).x).toBeCloseTo(40);
  });
});
