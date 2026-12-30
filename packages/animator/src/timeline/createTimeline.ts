import { createEmitter, type Emitter } from '@weasel-js/registry';
import { times, UNHELD, type Held } from '../engine/heirs';
import { createCrossings } from './crossings';
import { createEntry, type TimelineRegister } from './entry';
import { timelineEnd } from './nestedClock';
import { createPlayhead, landing, type Playhead } from './playhead';
import { createTrackSampler, type OpenTrackHold, type TrackSampler } from './trackHolds';
import type { EventTrack, TimelineEvent, TimelineHandle, TimelineOptions, Track } from './types';

export type { TimelineRegister } from './entry';

/** Where a timeline reports its crossings and laps to `animator.watch`. Each
 *  call site checks `watched` first, so an unwatched timeline builds nothing. */
export interface TimelineReport {
  readonly watched: boolean;
  /** `path` is a scratch stack the timeline goes on mutating; copy it to keep it. */
  fire(track: EventTrack, path: readonly number[], event: TimelineEvent, lateBy: number): void;
  lap(lap: number): void;
}

/** Samples `tracks` where `pos` stands. Off the animator's table, a finished timeline lets go of
 *  its targets again, each keeping what it now shows. */
function resample(sampler: TrackSampler, tracks: Track[], pos: Playhead, live: boolean): void {
  if (pos.time() < 0 || pos.time() > pos.duration()) return;
  sampler.apply(tracks, pos.time());
  if (!live) sampler.release();
}

/** Whether a time scale points toward 0, a signed zero by its sign. */
const backward = (scale: number): boolean => scale < 0 || Object.is(scale, -0);

/** Whether `onDone` has fired for the end the playhead stands at. A turn away from that end clears it,
 *  and a turn back before a frame or a seek sets it again: the playhead never left. */
function createDoneLatch() {
  let done = false;
  let turnedFrom: boolean | null = null;
  return {
    is: () => done,
    set() { done = true; },
    forget() { turnedFrom = null; },
    /** The latch as it stands, and a way back to it. */
    mark(): () => void {
      const [wasDone, wasTurnedFrom] = [done, turnedFrom];
      return () => { done = wasDone; turnedFrom = wasTurnedFrom; };
    },
    /** Turned toward the start when `back`; `atEnd` says whether the playhead stands at an end. True when it can play. */
    turn(back: boolean, atEnd: (back: boolean) => boolean): boolean {
      if (atEnd(back)) {
        if (turnedFrom === back) { done = true; turnedFrom = null; }
        return false;
      }
      if (done) turnedFrom = !back;
      done = false;
      return true;
    },
  };
}

/**
 * Create a timeline as a registered animator animation.
 *
 * The playhead is NOT the entry's `virtualNow` directly — it is
 * `virtualNow + offset`, where `offset` is what `seek` and looping move.
 *
 * A finished timeline leaves the animator's table, so `seek` and a
 * duration-extending `edit` re-register it. Staying registered instead would
 * hold a slot — and the rAF loop — open for every timeline ever created.
 */
export function createTimeline(
  register: TimelineRegister,
  id: number,
  opts: TimelineOptions,
  report?: TimelineReport,
  hold?: OpenTrackHold,
  /** -1 while the animator plays every animation backward. */
  direction: () => number = () => 1,
  /** What the staggers and loops it plays under leave it. */
  above: () => Held = () => UNHELD,
  watchDirection?: Emitter['subscribe'],
): TimelineHandle {
  const pos = createPlayhead(timelineEnd(opts), opts.loop ?? false);
  let lastVirtual = 0;
  const done = createDoneLatch();
  let canceled = false;

  const edited = createEmitter();
  const playback = createEmitter();
  const playbackChanged = playback.emit;
  let unwatchDirection: (() => void) | undefined;

  const sampler = createTrackSampler(hold, () => canceled);
  const crossings = createCrossings(opts, pos, report, () => canceled);

  /** Its time scale with those above it, whether or not anything is paused. */
  const scaleNow = (): number => times(entry.timeScale(), above().timeScale);
  const stands = (): boolean => entry.isPaused() || above().paused;

  const tick = (virtualNow: number, scale?: number): boolean => {
    lastVirtual = virtualNow;
    done.forget();
    const rate = scale ?? (stands() ? 0 : scaleNow());
    crossings.frame(rate);
    // A held playhead a seek left on the seam, or at the end, has not reached it until it plays: what sits there fires then.
    const parked = rate === 0 && (pos.onSeam() || pos.atEnd(false));
    if (!parked) pos.advance(virtualNow, crossings.wrapped);

    const finished = rate >= 0 && pos.atEnd(false) && !parked;
    const rewound = rate < 0 && pos.atEnd(true);
    pos.clamp();

    // Sampled before fired, so a handler reads the current frame's values.
    sampler.apply(opts.tracks, pos.time());
    // An `onTick` canceled it: it is off the table, and does nothing more.
    if (canceled) return true;
    const sought = crossings.fire();
    if (canceled) return true;
    crossings.book(virtualNow);

    if ((finished || rewound) && !done.is() && !sought) { done.set(); opts.onDone?.(); playbackChanged(); }
    // Re-read: `onDone` may have seeked back or extended the duration, and
    // retiring the entry would strand the replay its own handler just started.
    if (sought || (rate < 0 ? !pos.atEnd(true) : pos.time() < pos.duration()) || parked) return false;
    entry.retire();
    sampler.release();
    return true;
  };

  // Every cancel path inside the animator routes through here, so a timeline
  // canceled by key or by `cancelAll` is as dead as one canceled by hand.
  const onCancel = (commit = true): void => {
    const first = !canceled;
    canceled = true;
    entry.retire();
    crossings.retract();
    try {
      sampler.release(commit);
    } finally {
      if (first) playbackChanged();
    }
  };

  // As its own `pause`, `resume`, and `setTimeScale` do, below.
  const onHeld = (): void => {
    if (canceled || !entry.live()) return;
    if (above().paused) { crossings.retract(); crossings.halt(); } else rearm();
    playbackChanged();
  };

  const seed = { id, cancelKey: opts.cancelKey, tick, onCancel, onHeld, kind: 'timeline' as const, label: opts.label, progress: () => (pos.duration() > 0 ? pos.time() / pos.duration() : 1) };
  const entry = createEntry(register, seed, opts.autoplay === false);

  /** Put a finished timeline back on the animator's table. A re-registered
   *  entry's `virtualNow` restarts at 0, so `offset` carries the playhead. */
  const rearm = (): void => {
    if (canceled || !done.turn(scaleNow() * direction() < 0, pos.atEnd) || entry.live()) return;
    crossings.rearm();
    lastVirtual = 0;
    pos.rebase();
    entry.revive();
  };

  // Not left to the next frame: whoever seeks or edits and then reads a target sees it.
  const sampleNow = (): void => { if (!canceled) resample(sampler, opts.tracks, pos, entry.live()); };
  return {
    ...entry.base,
    // Not just `onCancel`: canceling a finished timeline never reaches the animator, yet a seek must not revive it.
    cancel(o) { onCancel(o?.commit !== false); entry.base.cancel(o); },
    pause() { entry.pause(); crossings.retract(); crossings.halt(); playbackChanged(); },
    // A finished timeline turned toward the end it stands away from plays again.
    resume() { entry.resume(); rearm(); playbackChanged(); },
    setTimeScale(s) { entry.setTimeScale(s); rearm(); playbackChanged(); },
    timeScale: entry.timeScale,
    isPaused: entry.isPaused,
    isCanceled: () => canceled,
    advancing() {
      if (canceled || !entry.live() || stands()) return false;
      const rate = scaleNow() * direction();
      return rate !== 0 && !pos.atEnd(rate < 0);
    },
    playsBackward: () => backward(scaleNow()) !== direction() < 0,
    seek(to) {
      const landed = landing(to, pos.duration(), pos.lapsLeft());
      crossings.retract();
      done.forget();
      pos.place(landed, lastVirtual);
      crossings.sought(landed);
      rearm();
      sampleNow();
      playbackChanged();
    },
    checkpoint() {
      const at = pos.mark();
      const latch = done.mark();
      const cursor = crossings.mark();
      return () => {
        crossings.retract();
        pos.restore(at, lastVirtual);
        latch();
        crossings.restored(cursor);
        rearm();
        sampleNow();
        playbackChanged();
      };
    },
    time: pos.time,
    duration: pos.duration,
    tracks: () => opts.tracks,
    setLoop(loop) {
      pos.setLoop(loop);
      crossings.retract();
      playbackChanged();
    },
    loop: pos.loop,
    edit(fn) {
      fn();
      sampler.edited();
      pos.setDuration(timelineEnd(opts));
      crossings.pulled();
      crossings.retract();
      rearm();
      sampleNow();
      edited.emit();
    },
    subscribe: edited.subscribe,
    subscribePlayback(changed) {
      const unsubscribe = playback.subscribe(changed);
      unwatchDirection ??= watchDirection?.(() => {
        rearm();
        playbackChanged();
      });
      return () => {
        unsubscribe();
        if (playback.size === 0) {
          unwatchDirection?.();
          unwatchDirection = undefined;
        }
      };
    },
  };
}
