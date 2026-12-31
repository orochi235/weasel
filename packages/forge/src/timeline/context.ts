import type { ClockHandle } from '@weasel-js/clock';
import { useLatest } from '@weasel-js/react';
import { useHeldClock, useTransportControl, useTrialClockHandle } from '@weasel-js/labkit';
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { loopOf, spanOverrideOf } from './clockSpec';
import { ownMoves, type PlayMoves, subscribeSpeed } from './moves';
import { shownTime } from './shown';
import type { TimelineSpan, SpanOverride } from './types';

/** The clock of the story rendering below it; null where the story declares no timeline. */
export const ClockContext = createContext<ClockHandle | null>(null);

/** The clock a lens's copy of a story reads and never drives: the trial's own. Any other clock below, one the copy
 *  makes or a `<HeldClock>` in it, is the copy's to move. */
export const BorrowedClockContext = createContext<ClockHandle | null>(null);

/** What `useTimeline` hands a story: where its playhead stands, and the moves the transport makes. Times in ms. */
export interface StoryTimeline {
  /** The playhead, in ms, always inside `span`. */
  time: number;
  playing: boolean;
  /** True loops without end, false plays one pass, and a number is how many passes play. */
  loop: boolean | number;
  rate: number;
  span: TimelineSpan;
  play(): void;
  pause(): void;
  /** Moves the playhead to `time` within the pass it stands in, clamped to `span`, as the transport's scrub bar does. */
  seek(time: number): void;
  setLoop(loop: boolean | number): void;
  setRate(rate: number): void;
  /** Replaces the declared span, for one the story only learns once it runs; null goes back to the declared one. */
  setSpan(span: SpanOverride | null): void;
}

function useClock(hook: string): ClockHandle {
  const held = useHeldClock();
  const story = useContext(ClockContext);
  // A held clock renders inside the story, so it is always the nearer of the two.
  const handle = held ?? story;
  if (!handle) {
    throw new Error(
      `${hook}: this story declares no timeline. Give it \`timeline: { duration }\`, or \`parameters.forge.timeline\` in CSF.`,
    );
  }
  return handle;
}

/** Subscribes to every change of `handle`'s clock: rate, seek, loop and declare, each frame it moves, and a paused
 *  speed change. */
function useClockChanges(handle: ClockHandle): (listener: () => void) => () => void {
  return useCallback(
    (listener) => {
      const offChange = handle.clock.subscribe(listener);
      const offFrame = handle.onFrame(listener);
      const offSpeed = subscribeSpeed(handle.clock, listener);
      return () => {
        offChange();
        offFrame();
        offSpeed();
      };
    },
    [handle],
  );
}

/** The story's playhead, in ms. Re-renders only the component calling it, on every move. Throws outside a story that
 *  declares a timeline. */
export function usePlayhead(): number {
  const handle = useClock('usePlayhead');
  return useSyncExternalStore(useClockChanges(handle), () => shownTime(handle.clock));
}

const validRate = (rate: number): boolean => Number.isFinite(rate) && rate > 0;

/** The moves through the trial's transport, so the story and the transport share one speed and a story's move counts
 *  as working the clock by hand, or on the clock itself where no transport works it. A transport over another clock goes unread, so its frames re-render
 *  nothing here. */
function usePlayMoves(handle: ClockHandle): PlayMoves {
  const resolved = useTrialClockHandle();
  const control = useTransportControl(resolved === handle ? undefined : null);
  const own = ownMoves(handle.clock);
  if (control === null) return own;
  const touching =
    <A extends unknown[]>(move: (...args: A) => void) =>
    (...args: A): void => {
      const { clock } = handle;
      const was = [clock.rate, clock.elapsed, clock.pass, clock.loop];
      move(...args);
      const now = [clock.rate, clock.elapsed, clock.pass, clock.loop];
      if (now.some((v, i) => !Object.is(v, was[i]))) control.touch();
    };
  return {
    speed: () => control.speed,
    play: control.play,
    pause: control.pause,
    setSpeed: control.setSpeed,
    // Not the transport's seek, which refuses a clock it does not scrub.
    seek: touching(own.seek),
    setLoop: touching(own.setLoop),
  };
}

const NO_MOVES: Pick<StoryTimeline, 'play' | 'pause' | 'seek' | 'setLoop' | 'setRate' | 'setSpan'> = {
  play() {},
  pause() {},
  seek() {},
  setLoop() {},
  setRate() {},
  setSpan() {},
};

/** The story's whole clock: playhead, span, play state, loop and rate, and the moves on them. In a lens's copy of the
 *  story the moves do nothing, since the clock is the original's. Throws outside a story that declares a timeline. */
export function useTimeline(): StoryTimeline {
  const handle = useClock('useTimeline');
  const borrowed = useContext(BorrowedClockContext) === handle;
  const { clock } = handle;
  const moves = usePlayMoves(handle);
  const latest = useLatest({ moves });
  useSyncExternalStore(
    useClockChanges(handle),
    () =>
      `${shownTime(clock)}|${clock.rate}|${String(clock.loop)}|${clock.origin}|${clock.duration}|${moves.speed()}`,
  );
  const time = shownTime(clock);
  const playing = clock.rate !== 0;
  const { loop } = clock;
  const rate = moves.speed();
  const { origin, duration } = clock;

  const own = useMemo(
    () => ({
      play: () => latest.current.moves.play(),
      pause: () => latest.current.moves.pause(),
      seek: (t: number) => latest.current.moves.seek(t),
      setLoop: (next: boolean | number) => latest.current.moves.setLoop(loopOf(next)),
      setRate: (next: number) => {
        if (validRate(next)) latest.current.moves.setSpeed(next);
      },
      setSpan: (span: SpanOverride | null) => handle.override(span ? spanOverrideOf(span) : null),
    }),
    [handle, latest],
  );
  const actions = borrowed ? NO_MOVES : own;
  return useMemo(
    () => ({ time, playing, loop, rate, span: { start: origin, end: origin + duration }, ...actions }),
    [time, playing, loop, rate, origin, duration, actions],
  );
}
