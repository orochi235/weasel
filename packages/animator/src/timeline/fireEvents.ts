import { lerp } from '@weasel-js/geom';
import { bookEvent, firstAfter, firstAtOrAfter, windowSpan } from './booking';
import type { TimelineReport } from './createTimeline';
import { nestedLength } from './length';
import { forwardRuns, retimed } from './nestedClock';
import type { EventBooking, TimelineEvent, TimelineTrack, Track } from './types';


/** Fires the events of `tracks` the playhead crossed going from `from` to `to`, at any depth.
 *  With `fromOpen`, an event exactly at `from` fires too. Stops once `moved` says a handler
 *  moved the playhead, and answers whether it did. `lateOf` answers how many root ms before the
 *  frame a time on `tracks`' clock was crossed: `to - t` at the root. */
export type FireEvents = (
  tracks: Track[], from: number, to: number, fromOpen: boolean, moved: () => boolean, lateOf?: (t: number) => number,
) => boolean;

/** Where a timeline has fired its events up to. Events fire only going forward: a move back
 *  fires nothing, and the next move forward fires from where it stopped. */
export interface EventCursor {
  /** Fires the events the playhead crossed going to `to`, and stands there, unless a handler
   *  moved the playhead; answers whether one did. */
  to(tracks: Track[], to: number): boolean;
  /** Stands at `t`. With `open`, an event exactly at `t` fires on the next move: where a seek
   *  lands, or a new lap starts. */
  place(t: number, open: boolean): void;
  /** Played backward to `t`: fires nothing, not even an event a seek left it open on, and stands
   *  there if it is behind the cursor. Answers false, as `to` does when no handler moved. */
  back(t: number): false;
}

/** `gone` says the timeline was canceled, which stops its firing as a handler's seek does. */
export function createEventCursor(fire: FireEvents, gone: () => boolean): EventCursor {
  let at = -Infinity;
  let open = false;
  let places = 0;
  return {
    to(tracks, to) {
      const was = places;
      // A handler that seeks has placed the cursor where playback goes on from.
      if (fire(tracks, at, to, open, () => places !== was || gone())) return true;
      at = to;
      open = false;
      return false;
    },
    place(t, o) {
      at = t;
      open = o;
      places += 1;
    },
    back(t) {
      if (t < at) {
        at = t;
        open = false;
      }
      return false;
    },
  };
}

/** `booking` is the timeline's booking clock: an event with `book` on a timeline with none warns, once. One inside a
 *  retimed nested timeline, which the booker does not book ahead, is booked as it is crossed. */
export function createEventFirer(report: TimelineReport | undefined, booking: EventBooking | undefined): FireEvents {
  // Track indexes from the root down to the track being fired, for `report`.
  const path: number[] = [];
  let warnedUnbooked = false;
  let retimedDepth = 0;
  const bookCrossed = (ev: TimelineEvent, lateBy: number): void => {
    if (!booking) {
      if (!warnedUnbooked) console.warn('timeline: an event has `book` but the timeline has no `booking` clock; it never books.');
      warnedUnbooked = true;
    } else if (retimedDepth > 0 && lateBy <= (booking.maxLate ?? Infinity)) bookEvent(ev, booking.clock.now());
  };
  const fire: FireEvents = (tracks, from, to, fromOpen, moved, lateOf = (t) => to - t) => {
    for (let k = 0; k < tracks.length; k += 1) {
      const track = tracks[k];
      if (track.kind === 'event') {
        const end = firstAfter(track.events, to);
        const first = (fromOpen ? firstAtOrAfter : firstAfter)(track.events, from);
        for (let i = first; i < end; i += 1) {
          const ev = track.events[i];
          const lateBy = Math.max(0, lateOf(ev.t));
          ev.fire?.(lateBy);
          if (report?.watched) {
            path.push(k);
            report.fire(track, path, ev, lateBy);
            path.pop();
          }
          if (ev.book) bookCrossed(ev, lateBy);
          if (moved()) return true;
        }
      } else if (track.kind === 'timeline') {
        // Outside its window a nested timeline does not exist, so its events neither fire nor book there.
        const [lo, hi] = windowSpan(track);
        const enters = from < lo;
        path.push(k);
        const stopped = fireNested(track, enters ? lo : from, Math.min(to, hi), enters || fromOpen, moved, lateOf);
        path.pop();
        if (stopped) return true;
      }
    }
    return false;
  };
  /** Fires `track`'s events crossed going from `from` to `to` on its parent's clock. */
  const fireNested = (
    track: TimelineTrack, from: number, to: number, fromOpen: boolean, moved: () => boolean, lateOf: (t: number) => number,
  ): boolean => {
    if (from > to) return false;
    if (retimed(track)) {
      for (const run of forwardRuns(track, from - track.at, to - track.at)) {
        // Through a remap a run's own clock is taken as moving evenly between its ends.
        const span = run.to - run.from;
        const parentAt = (t: number): number => track.at
          + (span > 0 ? lerp(run.parentFrom, run.parentTo, (t - run.from) / span) : run.parentTo);
        retimedDepth += 1;
        try {
          if (fire(track.timeline.tracks, run.from, run.to, run.opens || fromOpen, moved, (t) => lateOf(parentAt(t)))) return true;
        } finally { retimedDepth -= 1; }
      }
      return false;
    }
    const end = nestedLength(track.timeline);
    if (from - track.at > end) return false;
    return fire(track.timeline.tracks, from - track.at, Math.min(to - track.at, end), fromOpen, moved, (t) => lateOf(t + track.at));
  };
  return fire;
}
