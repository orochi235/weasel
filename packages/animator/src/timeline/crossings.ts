import { createBooker } from './booking';
import type { TimelineReport } from './createTimeline';
import { createEventCursor, createEventFirer } from './fireEvents';
import type { Landing, Playhead } from './playhead';
import type { TimelineOptions } from './types';

/** What a timeline's playhead crosses as it moves: the events it fires, the ones it books ahead
 *  on a clock, and the laps it reports. */
export interface Crossings {
  /** At the start of a frame playing at `rate`. A held playhead, at rate 0, fires nothing: what
   *  it sits on waits for playback to move. */
  frame(rate: number): void;
  /** After the playhead wrapped `laps` laps, below 0 when played back. */
  wrapped(laps: number): void;
  /** Fires the events the frame's move crossed, the outgoing lap's tail first; answers whether a
   *  handler moved the playhead, or a seek since the frame began did, which fires nothing. */
  fire(): boolean;
  /** Books what the frame's clock reaches; `virtualNow` is the entry's clock. */
  book(virtualNow: number): void;
  /** Stops every booking still ahead, while the playhead stands where they were booked from. */
  retract(): void;
  /** Playback stopped mid-frame: the frame books nothing more, whatever rate it started at. */
  halt(): void;
  /** After the playhead was brought back to where it stands without a seek: by an edit shortening the duration. */
  pulled(): void;
  /** After a seek landed. */
  sought(landed: Landing): void;
  /** After the entry's clock restarted at 0. */
  rearm(): void;
  /** Where the event cursor stands, for {@link Crossings.restored}. */
  mark(): CrossingsMark;
  /** After the playhead was put back at a checkpoint: the cursor goes back to `mark`, so nothing fired before it
   *  fires again, and what is booked ahead is booked again from there. Ends the frame's crossings, as a seek does. */
  restored(mark: CrossingsMark): void;
}

/** Where a timeline's event cursor stood. */
export interface CrossingsMark { readonly at: number; readonly open: boolean }

/** `gone` says the timeline was canceled, which stops its firing as a handler's seek does. */
export function createCrossings(
  opts: TimelineOptions, pos: Playhead, report: TimelineReport | undefined, gone: () => boolean,
): Crossings {
  const booker = opts.booking ? createBooker(opts.booking, {
    tracks: () => opts.tracks, duration: pos.duration, lapsLeft: pos.lapsLeft, lap: pos.lap, playhead: pos.time,
  }) : null;
  const events = createEventCursor(createEventFirer(report, opts.booking), gone);
  let rate = 0;
  // A frame that wrapped forward fires the outgoing lap's tail in `fire`, after the frame is sampled.
  let tail = false;
  let halted = false;
  // A seek since the frame began, from a track's `onTick` as it was sampled, ends its crossings as a handler's does.
  let seekedInFrame = false;

  return {
    frame(r) { rate = r; tail = false; halted = false; seekedInFrame = false; },
    wrapped(laps) {
      if (rate !== 0 && laps > 0) { tail = true; return; }
      events.place(laps > 0 ? -Infinity : pos.time(), false);
      if (report?.watched) report.lap(pos.lap());
    },
    fire() {
      if (seekedInFrame) { tail = false; return true; }
      if (tail) {
        tail = false;
        // Flushed before the new lap's, or an event between the last frame and `duration` is dropped.
        const sought = events.to(opts.tracks, pos.duration());
        if (!sought) events.place(-Infinity, false);
        if (report?.watched) report.lap(pos.lap());
        // A handler there that seeks ends the frame's crossings, as one in the lap it lands in does.
        if (sought) return true;
      }
      return rate > 0 ? events.to(opts.tracks, pos.time()) : rate < 0 && events.back(pos.time());
    },
    book(virtualNow) { if (!halted) booker?.tick(virtualNow, rate); },
    retract() { booker?.retract(); },
    halt() { halted = true; },
    pulled() { events.back(pos.time()); },
    sought(landed) {
      seekedInFrame = true;
      if (landed.laps > 0 && report?.watched) report.lap(pos.lap());
      events.place(landed.at, true);
      booker?.seek();
    },
    rearm() { booker?.rearm(); },
    mark: () => events.mark(),
    restored(mark) {
      seekedInFrame = true;
      events.place(mark.at, mark.open);
      booker?.seek();
    },
  };
}
