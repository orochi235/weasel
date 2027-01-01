import { declaredSpeed } from '@weasel-js/clock';
import { isDev } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import {
  type FrameOptions,
  framesSweep,
  Sequence,
  type SequenceProps,
  type Sweep,
} from '@weasel-js/ui/components/Sequence';
import {
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { HeldClockContext, TrialClockContext } from './contexts';
import { type HeldFrames, heldFrames } from './heldFrames';
import { type HeldMixRun, heldMixRun } from './heldMix';
import { runs, runTo } from './runTo';
import { resumeRateOf } from './transportHold';
import {
  type ClockCapability,
  type ClockPosition,
  createTrialClock,
  declaredShape,
  openingShape,
  type TrialClockHandle,
} from './trialClock';

/** Props for {@link HeldClock}. */
export interface HeldClockProps {
  /** The clock to open, or null to inherit the surrounding clocks while keeping the children mounted. */
  spec: ClockCapability | null;
  /** ms into the run it stands at, paused. */
  at: number;
  children: ReactNode;
}

/** The kinds of warning already given for a declaration. */
const warnedOf = createPart((_spec: ClockCapability) => new Set<string>());

/** Logs `message` in development once for `spec` and `kind`, however many held clocks open from it. */
function warnOnce(spec: ClockCapability, kind: string, message: string): void {
  if (!isDev()) return;
  const kinds = warnedOf(spec);
  if (kinds.has(kind)) return;
  kinds.add(kind);
  console.warn(message);
}

const openHeld = (spec: ClockCapability, at?: ClockPosition): TrialClockHandle =>
  createTrialClock({ ...spec, rate: 0, speed: declaredSpeed(spec) }, at);

/** `spec`, keeping its whole run where its clock plays to a time with a mix: what is read there, by whatever wraps the
 *  mix, steps through the frames of the run, which its history holds. */
const steppedWhole = (spec: ClockCapability): ClockCapability =>
  spec.mix && spec.seekable === false && spec.step
    ? { ...spec, keep: Number.POSITIVE_INFINITY }
    : spec;

/** A held clock opened from `spec` and placed at `at`. With no mix, or one read off `run`, a clock's run builds up
 *  nothing but its position, and nothing hears one that is only opening, so it opens there instead of playing up to
 *  it. */
function openPlaced(
  spec: ClockCapability,
  run: HeldMixRun | null,
  at: number,
  line: Line,
): TrialClockHandle {
  if (run) {
    const placed = openPlaced(spec, null, at, line);
    return { ...placed, mix: run.view(placed.clock) };
  }
  const handle = openHeld(steppedWhole(spec));
  // A `start` can open a seekable clock with a mix past what its history reaches back to.
  const straight = handle.clock.seekable
    ? !reaches(handle, at)
    : runs(handle) && !handle.mix && at > handle.clock.elapsed;
  if (straight) {
    const passEnd = sideOf(handle, at, line) === 'end';
    return openHeld(spec, { elapsed: at, rate: 0, ...(passEnd ? { passEnd } : {}) });
  }
  place(spec, handle, at, line);
  return handle;
}

/** Whether `handle`'s clock can be moved to `at` where it stands, rather than opened again: a clock that runs there
 *  goes only forward, and one with a mix back only as far as its history. */
const reaches = (handle: TrialClockHandle, at: number): boolean =>
  handle.clock.seekable || runs(handle) ? Math.max(0, at) >= handle.clock.horizon : true;

/** Whether `at` falls on the end of a pass: held there, a looping clock shows that pass's end, not the next's start.
 *  Settled against the product, as the clock places a pass: `%` can leave a remainder on the line. */
function endsPass(duration: number, at: number): boolean {
  if (!(at > 0) || !Number.isFinite(duration) || !(duration > 0)) return false;
  const pass = Math.floor(at / duration);
  return pass * duration === at || (pass + 1) * duration === at;
}

/** Which side of a pass's line a held time stands on; unset, the end of the pass it closes. */
type Line = 'start' | 'end' | undefined;

const sideOf = ({ clock }: TrialClockHandle, at: number, line: Line): 'start' | 'end' =>
  line ?? (endsPass(clock.duration, at) ? 'end' : 'start');

/** Moves `handle`'s paused clock to `at`, as far as it can go. */
function place(spec: ClockCapability, handle: TrialClockHandle, at: number, line: Line): void {
  const { clock } = handle;
  const side = sideOf(handle, at, line);
  if (clock.seekable) clock.seek(at, side);
  else if (!runs(handle))
    warnOnce(
      spec,
      'stays',
      `[labkit] a clock held at ${at}ms that is not seekable stays where it opens; a \`step\` in its declaration runs it there`,
    );
  else if (at < clock.elapsed)
    warnOnce(
      spec,
      'before',
      `[labkit] a clock that is not seekable opens at ${clock.elapsed}ms and cannot run back to ${at}ms; a time held before it shows where it opens`,
    );
  else runTo(handle, at, side);
}

/** Has a paused clock's next sync report a frame, which it reports only for a change, and placing it may make none.
 *  The rate it writes for a moment is the one its transports resume at, so they keep it. */
function markMoved(handle: TrialClockHandle): void {
  handle.clock.rate = resumeRateOf(handle.clock);
  handle.clock.rate = 0;
}

/** A declaration held clocks open from; where they read its mix off a run, the run, and the declaration without it. */
interface HeldSource {
  spec: ClockCapability;
  run: HeldMixRun | null;
}

/** One `<HeldClock>`'s clock across renders: kept while its source stays and it can reach each new `at`. */
function createHeldKeeper() {
  let held: { source: HeldSource; clock: HeldFrames } | null = null;
  return {
    /** The clock to hold `at` with, for a render: the kept one where it can reach `at`, left where it stands for
     *  `keep` to move, else one opened and placed there, which nothing listens to yet. */
    take(source: HeldSource, at: number, line: Line): HeldFrames {
      if (held && held.source === source && reaches(held.clock.handle, at)) return held.clock;
      return heldFrames(openPlaced(source.spec, source.run, at, line));
    },
    clear(): void {
      held = null;
    },
    /** Commits `clock` at `at`: moves it there if it is the one kept, unheard, and has its next sync report a frame. */
    keep(source: HeldSource, clock: HeldFrames, at: number, line: Line): void {
      const kept = held?.clock === clock;
      clock.unshown(() => {
        if (kept) place(source.spec, clock.handle, at, line);
      });
      held = { source, clock };
      markMoved(clock.handle);
    },
  };
}

/** Whether two declarations open the same held clock; `mix` aside, which is made anew with each. A held clock is
 *  paused, so `rate` counts only through the speed it declares. */
function sameDeclaration(a: ClockCapability, b: ClockCapability): boolean {
  return declaredShape(a) === declaredShape(b) && openingShape(a) === openingShape(b);
}

/** `spec`, kept the same object while it declares the same clock, as one written inline is new each render. */
function useDeclared(spec: ClockCapability | null): ClockCapability | null {
  const [kept, setKept] = useState(spec);
  const current = kept && spec && sameDeclaration(kept, spec) ? kept : spec;
  if (current !== kept) setKept(current);
  return current;
}

/** `spec` as a source, kept while it declares the same clock. */
function useSource(spec: ClockCapability): HeldSource;
function useSource(spec: ClockCapability | null): HeldSource | null;
function useSource(spec: ClockCapability | null): HeldSource | null {
  const declared = useDeclared(spec);
  return useMemo(() => {
    if (!declared) return null;
    const run = heldMixRun(declared);
    if (!run) return { spec: declared, run };
    const { mix: _read, ...bare } = declared;
    return { spec: bare, run };
  }, [declared]);
}

/**
 * A clock of its own for what renders inside, opened from `spec` and paused at
 * `at`: `useTrialClock` and `useClockFrame` there read it in place of the
 * trial's. A new `at` moves the same clock. A clock that is not seekable is run
 * there, `step` ms a frame, from where it stands or, for an earlier `at`, from
 * its start again; `useClockFrame` hears none of those frames, only the held moment, once, whenever it mounts. It joins no registry, so the lab's transport and a still leave it be.
 *
 * Where a clock that is not seekable declares a blits mix, `useTrialMix` inside gives that mix as it stands at the
 * held time, for reading only: `now`, `probe`, `assess`, and `project`. A mix the declaration's own factory keeps
 * hold of is the run's, not the moment's.
 */
export function HeldClock(props: HeldClockProps): ReactElement {
  const { spec, ...rest } = props;
  return <HeldAt {...rest} source={useSource(spec)} line={undefined} />;
}

interface HeldAtProps extends Omit<HeldClockProps, 'spec'> {
  source: HeldSource | null;
  line: Line;
}

/** {@link HeldClock}, standing on `line`'s side of a pass's line. */
function HeldAt({ source, at, line, children }: HeldAtProps): ReactElement {
  const [keeper] = useState(createHeldKeeper);
  // A new object for each `at`, though the handle is kept, so each held time syncs once.
  const held = useMemo(
    () => source && { source, clock: keeper.take(source, at, line), at, line },
    [keeper, source, at, line],
  );
  const handle = held?.clock.handle;
  const parentHeld = useContext(HeldClockContext);
  const parentTrial = useContext(TrialClockContext);
  // The committed tree listens to a kept clock and a render can be dropped, so it moves only once `at` commits.
  useLayoutEffect(() => {
    if (held) keeper.keep(held.source, held.clock, held.at, held.line);
    else keeper.clear();
  }, [keeper, held]);
  // Children's effects run first, so their frame listeners hear this one sync.
  useEffect(() => held?.clock.handle.clock.sync(performance.now()), [held]);
  return (
    <HeldClockContext.Provider value={handle ?? parentHeld}>
      <TrialClockContext.Provider value={handle ?? parentTrial}>
        {children}
      </TrialClockContext.Provider>
    </HeldClockContext.Provider>
  );
}

/** The clock the nearest {@link HeldClock} holds, else null: for a host whose own playhead hook
 *  should read a held moment rather than the clock it provides. */
export function useHeldClock(): TrialClockHandle | null {
  return useContext(HeldClockContext);
}

/** Props for {@link ClockFrames}: a `Sequence`'s, less the sweep it makes itself, and how far apart its frames are. */
export type ClockFramesProps = Omit<SequenceProps<number>, 'sweep' | 'across' | 'children'> &
  Omit<FrameOptions, 'label' | 'from'> & {
    spec: ClockCapability;
    /** What each frame shows; anything in it reading the trial's clock reads the frame's. */
    children: ReactNode | ((elapsed: number) => ReactNode);
  };

/** The frames of `spec`'s run a held clock can stand at. A clock that is not seekable stands at none before it opens,
 *  so its frames are its opening and those of the sweep after it; with no `step` to run by, its opening alone. */
function reachableSweep(spec: ClockCapability, options: FrameOptions): Sweep<number> {
  if (spec.seekable !== false) return framesSweep(spec, options);
  // Read off a clock, as `start` may be `'end'` or past the run; its mix is not needed for that.
  const { mix: _unplayed, ...bare } = spec;
  const handle = openHeld(bare);
  const opens = handle.clock.elapsed;
  const further = runs(handle);
  const sweep = framesSweep(spec, { ...options, from: opens });
  return {
    ...sweep,
    at: (u) => (further ? Math.max(opens, sweep.at(u)) : opens),
    *walk() {
      yield opens;
      if (!further) return;
      for (const at of sweep.walk()) if (at > opens) yield at;
    },
  };
}

/** The frames of `spec`'s run, `every` ms apart, each under a {@link HeldClock} at its time. A clock that is not
 *  seekable starts at the time it opens, and shows that alone where it has no `step` to run by. A frame on a pass's
 *  line is the next pass's start, as the sweep walks it. A blits mix on a clock that is not seekable is played once
 *  for all of them, and once more for each further subject whose state a patch steps by the frame. */
export function ClockFrames({
  spec,
  every,
  passes,
  children,
  ...rest
}: ClockFramesProps): ReactElement {
  const source = useSource(spec);
  const sweep = useMemo(
    () => reachableSweep(source.spec, { every, ...(passes ? { passes } : {}) }),
    [source, every, passes],
  );
  return (
    <Sequence {...rest} sweep={sweep}>
      {(t) => (
        <HeldAt source={source} at={t} line="start">
          {typeof children === 'function' ? children(t) : children}
        </HeldAt>
      )}
    </Sequence>
  );
}
