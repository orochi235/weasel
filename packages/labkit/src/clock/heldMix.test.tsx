/** What a held clock's mix reads, against a clock played there with every frame read, and how many steps that takes. */
import { kit, type Mix, mix, patch, sum, type Transport } from '@msb235/blits';
import { render } from '@testing-library/react';
import { createClock } from '@weasel-js/clock';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClockFrames, HeldClock } from './HeldClock';
import { useClockFrame, useTrialMix } from './hooks';

const played = vi.hoisted(() => ({ frames: 0 }));
vi.mock('@weasel-js/clock', async (load) => {
  const clock = await load<typeof import('@weasel-js/clock')>();
  return {
    ...clock,
    createClock: (...args: Parameters<typeof clock.createClock>) => {
      const handle = clock.createClock(...args);
      let at = handle.clock.elapsed;
      handle.onFrame((elapsed) => {
        if (elapsed !== at) played.frames += 1;
        at = elapsed;
      });
      return handle;
    },
  };
});

interface Pose {
  x: number;
}
const K = kit<Pose>({ x: sum() });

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
const climb = patch<string, Pose>(2000, (phase) => ({ x: phase * 100 }), { writes: ['x'] });

type Cued = typeof spring | typeof climb;
const mixOf =
  (cued: Cued, stepMs?: number) =>
  (transport: Transport): Mix<string, Pose> => {
    const m = mix<string, Pose>(K, { transport, ...(stepMs ? { stepMs } : {}) });
    m.cue({ patch: cued as typeof climb, loop: true });
    return m;
  };

const specOf = (make: ReturnType<typeof mixOf>, step = 10) => ({
  duration: 1000,
  loop: 2,
  seekable: false,
  step,
  mix: make,
});

/** The pose of `subject` at `at` on a clock played there from its start, read at every frame. */
function live(spec: Parameters<typeof createClock>[0], at: number, subject = 'a'): number {
  const handle = createClock(spec);
  const m = handle.mix as Mix<string, Pose>;
  handle.onFrame(() => m.probe(subject));
  if (at > 0) handle.runTo(at);
  return m.probe(subject).x;
}

/** Reads `subjects` off the mix on each frame its clock reports. */
function Read({
  subjects = ['a'],
  into,
}: {
  subjects?: string[];
  into: (poses: number[]) => void;
}) {
  const m = useTrialMix<Mix<string, Pose>>();
  useClockFrame(() => into(subjects.map((s) => m?.probe(s).x ?? Number.NaN)));
  return null;
}

/** What each frame of `spec` reads. */
function framesOf(spec: ReturnType<typeof specOf>, every: number, subjects?: string[]): number[][] {
  const read: number[][] = [];
  render(
    <ClockFrames aria-label="Run" spec={spec} every={every} passes="all">
      <Read {...(subjects ? { subjects } : {})} into={(poses) => read.push(poses)} />
    </ClockFrames>,
  );
  return read;
}

beforeEach(() => {
  played.frames = 0;
});

describe('a ClockFrames frame’s mix', () => {
  const times = [0, 500, 1000, 1500, 2000];

  it.each([
    ['a patch with no state', climb, undefined],
    ['a patch stepped once a frame', spring, undefined],
    ['a patch stepped at a fixed interval', spring, 5],
  ])('reads %s as a run played there does, in one pass', (_name, cued, stepMs) => {
    const spec = specOf(mixOf(cued, stepMs));
    const expected = times.map((at) => live(spec, at));
    played.frames = 0;
    const read = framesOf(spec, 500);
    expect(read).toHaveLength(times.length);
    for (const [i, [x]] of read.entries()) expect(x).toBeCloseTo(expected[i] as number, 8);
    expect(played.frames).toBe(200);
  });

  it('reads frames that fall between the steps of the run', () => {
    const spec = specOf(mixOf(spring), 70);
    const expected = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => live(spec, i * 200));
    const read = framesOf(spec, 200);
    expect(read).toHaveLength(expected.length);
    for (const [i, [x]] of read.entries()) expect(x).toBeCloseTo(expected[i] as number, 8);
  });

  it('reads every subject, playing a pass for each that builds up state and none for more frames', () => {
    const spec = specOf(mixOf(spring));
    const expected = live(spec, 1500);
    played.frames = 0;
    const read = framesOf(spec, 250, ['a', 'b', 'c']);
    for (const x of read[6] as number[]) expect(x).toBeCloseTo(expected, 8);
    expect(played.frames).toBeLessThanOrEqual(3 * 200);
  });

  it('plays nothing for frames that read no mix', () => {
    render(
      <ClockFrames aria-label="Run" spec={specOf(mixOf(spring))} every={500} passes="all">
        <i />
      </ClockFrames>,
    );
    expect(played.frames).toBe(0);
  });

  it.each([
    ['keeps', () => ({})],
    [
      'forwards the methods of',
      (inner: Mix<string, Pose>) => ({
        probe: inner.probe.bind(inner),
        project: inner.project.bind(inner),
      }),
    ],
  ])('plays a run for each frame of a mix that only %s one on the clock', (_name, forwarded) => {
    const spec = {
      ...specOf(mixOf(climb)),
      mix: (transport: Transport) => {
        const inner = mixOf(climb)(transport);
        return {
          ...forwarded(inner),
          get now() {
            return inner.now;
          },
          x: () => inner.probe('a').x,
        };
      },
    };
    const read: number[] = [];
    function Own() {
      const m = useTrialMix<ReturnType<typeof spec.mix>>();
      useEffect(() => {
        read.push(m?.x() ?? Number.NaN);
      }, [m]);
      return null;
    }
    render(
      <ClockFrames aria-label="Run" spec={spec} every={500} passes="all">
        <Own />
      </ClockFrames>,
    );
    expect(read.map(Math.round)).toEqual([0, 25, 50, 75, 0]);
  });
});

describe('a held clock whose mix only wraps one on the clock', () => {
  /** What wraps the mix gives its poses alone, so nothing outside it can tell which subjects it reads. */
  const wrapped = (transport: Transport) => {
    const inner = mixOf(spring)(transport);
    return {
      get now() {
        return inner.now;
      },
      x: (subject: string) => inner.probe(subject).x,
    };
  };
  function Own({ subjects, into }: { subjects: string[]; into: (poses: number[]) => void }) {
    const m = useTrialMix<ReturnType<typeof wrapped>>();
    useClockFrame(() => into(subjects.map((s) => m?.x(s) ?? Number.NaN)));
    return null;
  }

  it('reads in each frame what a run read at every frame does', () => {
    const plain = specOf(mixOf(spring));
    const expected = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000].map((at) => live(plain, at));
    const read: number[][] = [];
    render(
      <ClockFrames aria-label="Run" spec={{ ...plain, mix: wrapped }} every={250} passes="all">
        <Own subjects={['a', 'b']} into={(poses) => read.push(poses)} />
      </ClockFrames>,
    );
    expect(read).toHaveLength(expected.length);
    for (const [i, poses] of read.entries())
      for (const x of poses) expect(x).toBeCloseTo(expected[i] as number, 8);
  });

  it('reads it moved on and back, with subjects first read late, in a run that never ends', () => {
    const plain = { ...specOf(mixOf(spring)), loop: true };
    const spec = { ...plain, mix: wrapped };
    let read: number[] = [];
    const held = (at: number, subjects: string[]) => (
      <HeldClock spec={spec} at={at}>
        <Own
          subjects={subjects}
          into={(poses) => {
            read = poses;
          }}
        />
      </HeldClock>
    );
    const { rerender } = render(held(5000, ['a']));
    expect(read[0]).toBeCloseTo(live(plain, 5000), 8);
    for (const [at, subjects] of [
      [9000, ['a', 'b']],
      [700, ['a']],
      [6400, ['c', 'a']],
    ] as const) {
      rerender(held(at, [...subjects]));
      for (const x of read) expect(x).toBeCloseTo(live(plain, at), 8);
    }
  });
});

describe('a HeldClock’s mix', () => {
  const probed = new Set<string>();
  /** Counts its time a step at a time, noting which subjects a step is taken for. */
  const counted = patch<string, Pose, { x: number }>(2000, (_phase, _subject, { state }) => state, {
    writes: ['x'],
    state: () => ({ x: 0 }),
    step: (s, dt, subject) => {
      probed.add(subject);
      s.x += dt;
    },
  });

  it('reads what a run played there does, moved on and back', () => {
    const spec = specOf(mixOf(spring));
    let last = Number.NaN;
    const held = (at: number) => (
      <HeldClock spec={spec} at={at}>
        <Read
          into={([x]) => {
            last = x as number;
          }}
        />
      </HeldClock>
    );
    const { rerender } = render(held(500));
    expect(last).toBeCloseTo(live(spec, 500), 8);
    rerender(held(1200));
    expect(last).toBeCloseTo(live(spec, 1200), 8);
    rerender(held(300));
    expect(last).toBeCloseTo(live(spec, 300), 8);
  });

  it('stops reading along its run the subjects it no longer shows', () => {
    const spec = specOf(mixOf(counted as unknown as Cued));
    let last = Number.NaN;
    const held = (i: number) => (
      <HeldClock spec={spec} at={(i + 1) * 50}>
        <Read
          subjects={[`s${i}`]}
          into={([x]) => {
            last = x as number;
          }}
        />
      </HeldClock>
    );
    const { rerender } = render(held(0));
    for (let i = 1; i < 12; i++) {
      probed.clear();
      rerender(held(i));
      expect(probed.size).toBeLessThanOrEqual(3);
      expect(last).toBeCloseTo((i + 1) * 50, 8);
    }
  });

  it('stops reading along its run the subjects it showed before at the one time it is held at', async () => {
    probed.clear();
    const spec = specOf(mixOf(counted as unknown as Cued));
    let read: number[] = [];
    function Selected({ ids }: { ids: string[] }) {
      const m = useTrialMix<Mix<string, Pose>>();
      useEffect(() => {
        read = ids.map((id) => m?.probe(id).x ?? Number.NaN);
      }, [m, ids]);
      return null;
    }
    const held = (i: number) => (
      <HeldClock spec={spec} at={500}>
        <Selected ids={[`a${i}`, `b${i}`]} />
      </HeldClock>
    );
    const { rerender } = render(held(0));
    for (let i = 1; i < 10; i++) {
      await new Promise((later) => setTimeout(later, 0));
      probed.clear();
      rerender(held(i));
      expect(probed.size).toBeLessThanOrEqual(4);
      for (const x of read) expect(x).toBeCloseTo(500, 8);
    }
  });

  it('reads ahead of the time it is held at', () => {
    const spec = specOf(mixOf(spring));
    let ahead = Number.NaN;
    function Ahead() {
      const m = useTrialMix<Mix<string, Pose>>();
      useEffect(() => {
        if (m) ahead = m.project(m.now + 250).probe('a').x;
      }, [m]);
      return null;
    }
    render(
      <HeldClock spec={spec} at={500}>
        <Ahead />
      </HeldClock>,
    );
    expect(ahead).toBeCloseTo(live(spec, 750), 8);
  });
});
