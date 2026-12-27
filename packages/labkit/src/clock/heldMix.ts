import type { Doubt, Mix, Transport, TransportProjection } from '@msb235/blits';
import { declaredSpeed } from '@weasel-js/clock';
import { createReaders } from './heldMixReaders';
import { runs, runTo, type SteppedClock } from './runTo';
import {
  type ClockCapability,
  type ClockedMix,
  createTrialClock,
  spanOf,
  type TrialClock,
} from './trialClock';

type AnyMix = Mix<unknown, Record<string, unknown>>;

/** A run of a mix clock that held clocks read at their own times, rather than each playing one of its own. */
export interface HeldMixRun {
  /** The run's mix as it stands at `clock`'s time, for reading only: `now`, `probe`, `assess`, and `project`. */
  view(clock: TrialClock): ClockedMix;
}

/** Whether `mix` is a mix of `transport`'s own, which its projections read at another time. A wrapper that only follows
 *  one is not, whatever methods it forwards. */
function readable(transport: Transport, mix: ClockedMix | null): mix is AnyMix {
  if (mix === null) return false;
  try {
    transport.project(transport.now).of(mix as AnyMix);
    return true;
  } catch {
    return false;
  }
}

interface OpenRun {
  handle: SteppedClock;
  transport: Transport;
  mix: AnyMix;
  opensAt: number;
}

/** Notes a subject a view follows, and whether the run is played again for it. */
type Note = (subject: unknown, replays?: boolean) => void;

/** Opens `spec`'s clock where its run starts, to keep all of it and the state at every step; null for a clock that
 *  does not reach a time by running, or a mix that cannot be read at another time. */
function open(spec: ClockCapability): OpenRun | null {
  const { mix: make, step } = spec;
  if (!make || !step || spec.seekable !== false) return null;
  let transport: Transport | undefined;
  const handle = createTrialClock({
    ...spec,
    rate: 0,
    speed: declaredSpeed(spec),
    keep: Number.POSITIVE_INFINITY,
    // Under a step, so a sum of steps that rounds short of one still keeps a copy.
    keepEvery: step / 2,
    mix: (t) => {
      transport = t;
      return make(t);
    },
  });
  const { mix } = handle;
  if (!runs(handle) || !transport || !readable(transport, mix)) return null;
  return { handle, transport, mix, opensAt: handle.clock.elapsed };
}

/**
 * The run `spec` declares, played as far as what reads it needs and read back at each time asked for; null where it
 * cannot be read back, and a held clock has to play there itself.
 *
 * A patch with a `step` builds up a subject's state only while that subject is read. So a subject whose state was
 * made in one leap has the run played again with it read at every frame, as a clock on screen would have read it. A
 * subject no view reads any more leaves with the run it was read along.
 */
export function heldMixRun(spec: ClockCapability): HeldMixRun | null {
  const first = open(spec);
  if (!first) return null;
  let run = first;
  let read: TransportProjection | null = null;
  const readers = createReaders();
  /** The subjects the run is played with. */
  let followed = new Set<unknown>();

  /** Plays on until the run covers `at`, in whole steps from its start so where it has been read changes none. */
  const cover = (at: number): void => {
    const { handle, opensAt } = run;
    const to = Math.min(at, spanOf(handle.clock));
    if (to <= handle.clock.elapsed) return;
    const steps = Math.ceil((to - opensAt) / handle.step);
    read = null;
    const stop = handle.onFrame(() => {
      for (const subject of followed) run.mix.probe(subject);
    });
    runTo(handle, Math.max(to, opensAt + steps * handle.step));
    stop();
  };

  const reading = (at: number) => {
    cover(at);
    if (read?.timestamp !== at) read = run.transport.project(at);
    return read.of(run.mix);
  };

  /** Plays the run again from its start with what is still read, read along the way. */
  const follow = (): void => {
    const reached = run.handle.clock.elapsed;
    followed = readers.subjects();
    run = open(spec) ?? run;
    read = null;
    cover(reached);
  };

  /** The reading at `at` that `subject` can be taken from, for a view that `note`s each subject it follows. */
  const readingFor = (at: number, subject: unknown, note: Note) => {
    // Nothing has played yet, so following the first subject read costs no second run.
    if (followed.size === 0 && run.handle.clock.elapsed === run.opensAt) followed.add(subject);
    const found = reading(at);
    if (followed.has(subject)) {
      note(subject);
      return found;
    }
    const doubts: Doubt[] = Object.values(found.assess(subject));
    if (!doubts.includes('stepped')) return found;
    note(subject, true);
    follow();
    return reading(at);
  };

  const projection = (at: number, note: Note) => ({
    timestamp: at,
    probe: (subject: unknown, out?: Record<string, unknown>) =>
      readingFor(at, subject, note).probe(subject, out),
    assess: (subject: unknown) => readingFor(at, subject, note).assess(subject),
  });

  return {
    view(clock) {
      const reads = readers.add(clock);
      const note: Note = (subject, replays) => readers.note(reads, subject, replays);
      const here = () => projection(clock.elapsed, note);
      const view = {
        get now() {
          return clock.elapsed;
        },
        probe: (subject: unknown, out?: Record<string, unknown>) => here().probe(subject, out),
        assess: (subject: unknown) => here().assess(subject),
        project: (at: number) => projection(at, note),
      };
      return view;
    },
  };
}
