import { createTimeline, type TimelineRegister } from './createTimeline';
import type { SampledTrack, TimelineHandle, TimelineOptions } from './types';

/** A trivial two-key sampled track, for tests that only care about timing. */
export const numberTrack = (onTick: (v: number) => void): SampledTrack<number> => ({
  kind: 'sampled',
  keys: [{ t: 0, value: 0 }, { t: 100, value: 100 }],
  onTick,
});

export interface TimelineTestHandle {
  handle: TimelineHandle;
  /** Feed a virtual clock reading to the timeline's registered tick. A no-op
   *  returning the last finished state once the timeline has parked and
   *  nothing has re-registered it — mirroring a real animator, which drops a
   *  finished entry from its active set instead of ticking it forever. */
  advance: (virtualNow: number) => boolean;
  /** Tick the timeline whether or not it has parked, as a driver that never drops it would. */
  tickParked: (virtualNow: number) => boolean;
  isCancelled: () => boolean;
  isPaused: () => boolean;
}

export type MakeTimelineOptions = Omit<TimelineOptions, 'tracks'> & {
  tracks?: TimelineOptions['tracks'];
  /** -1 while the stand-in animator plays every animation backward. Default 1. */
  direction?: () => number;
};

/** Drives a `createTimeline` instance through a fake `register`, standing in
 *  for the animator. The one clock driver shared by every timeline test. */
export function makeTimeline({ direction, ...opts }: MakeTimelineOptions): TimelineTestHandle {
  let tick: ((virtualNow: number, scale?: number) => boolean) | null = null;
  let onCancel: (() => void) | undefined;
  let active = false;
  let lastFinished = false;
  let cancelled = false;
  let paused = false;
  let scale = 1;

  const register: TimelineRegister = (seed) => {
    tick = seed.tick;
    onCancel = seed.onCancel;
    active = true;
    return {
      id: seed.id,
      cancel: () => { cancelled = true; active = false; onCancel?.(); },
      pause: () => { paused = true; },
      resume: () => { paused = false; },
      setTimeScale: (s) => { scale = s; },
      timeScale: () => scale,
      isPaused: () => paused,
    };
  };

  const handle = createTimeline(register, 1, {
    ...opts,
    tracks: opts.tracks ?? [numberTrack(() => {})],
  }, undefined, undefined, direction);

  return {
    handle,
    advance: (virtualNow: number): boolean => {
      if (!active) return lastFinished;
      lastFinished = tick!(virtualNow, paused ? 0 : scale);
      if (lastFinished) active = false;
      return lastFinished;
    },
    tickParked: (virtualNow: number): boolean => tick!(virtualNow, paused ? 0 : scale),
    isCancelled: () => cancelled,
    isPaused: () => paused,
  };
}
