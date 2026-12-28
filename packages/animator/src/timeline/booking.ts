import { passPlacements, type PlacedEvent } from './bookingPasses';
import { createClockEstimate } from './clockEstimate';
import { nestedLength } from './length';
import { retimed } from './nestedClock';
import type { EventBooking, EventBookingHandle, EventTrack, NestedTimeline, TimelineEvent, TimelineTrack, Track } from './types';

/** A pending booking a rate change or resync moves by more than this is
 *  retracted and booked again; anything less is left standing. */
const RETIME_MS = 1;

/** Index of the first event after `t`, on a track placed at `at`. Binary search: tracks may be long. The times are
 *  compared as placed: a placed time less `at` can round short of the event it came from, and find it again. */
export function firstAfter(events: readonly { t: number }[], t: number, at = 0): number {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at + events[mid].t > t) hi = mid; else lo = mid + 1;
  }
  return lo;
}

/** Index of the first event at or after `t`, on a track placed at `at`. */
export function firstAtOrAfter(events: readonly { t: number }[], t: number, at = 0): number {
  let i = firstAfter(events, t, at);
  while (i > 0 && at + events[i - 1].t === t) i -= 1;
  return i;
}

const bits = new Float64Array(1);
const word = new BigInt64Array(bits.buffer);
/** The last double before `t`, so a span closed there reads as one open at `t`. */
const justBefore = (t: number): number => {
  if (!Number.isFinite(t)) return t;
  if (t === 0) return -Number.MIN_VALUE;
  bits[0] = t;
  word[0] += t > 0 ? -1n : 1n;
  return bits[0]!;
};

/** The parent times a nested timeline exists at, `track.window`'s `[in, out)` read as a closed span, as event
 *  firing and booking read theirs; all of them without a window. */
export function windowSpan(track: TimelineTrack): readonly [number, number] {
  const w = track.window;
  return w ? [w[0], justBefore(w[1])] : [-Infinity, Infinity];
}

/** The timeline state a booker reads. `lap` counts wraps since creation and is
 *  never reset, so a (lap, root time) pair names one crossing for good. */
export interface BookerHost {
  tracks(): Track[];
  duration(): number;
  /** Laps still allowed after the current one; `Infinity` when endless. */
  lapsLeft(): number;
  lap(): number;
  playhead(): number;
}

export interface Booker {
  /** After the frame's wraps and crossings. `scale` is the effective one this
   *  frame's virtual time advanced at, zero while paused. */
  tick(virtualNow: number, scale: number): void;
  /** Stop every booking still ahead of both the playhead and the clock, and
   *  let the next tick book that span again. */
  retract(): void;
  /** After the playhead jumped. Call `retract` first, while it still reads the
   *  old playhead. */
  seek(): void;
  /** After the animator restarted the timeline's virtual clock at zero. */
  rearm(): void;
}

/** Every event at root time `<= r` in lap `lap` has been taken; with `open`,
 *  only those before `r`, which is where a seek leaves the cursor. */
interface Cursor { lap: number; r: number; open?: boolean }

interface Booking {
  event: TimelineEvent;
  track: EventTrack;
  /** The placement of `track` it was booked from: see {@link placeKey}. */
  place: string;
  lap: number;
  r: number;
  /** Where the playhead stood when it was booked: a seek landing behind this makes the next arrival a new crossing. */
  from: Cursor;
  when: number;
  handle?: EventBookingHandle;
}

/** Where a nested timeline starting at root time `from` stops, inside parents that stop at `end`. */
const endWithin = (end: number, from: number, timeline: NestedTimeline): number =>
  Math.min(end, from + nestedLength(timeline));

/** `laps` laps of `duration`: none of an endless duration is none, not `NaN`. */
const lapsOf = (laps: number, duration: number): number => (laps === 0 ? 0 : laps * duration);

const isAfter = (a: Cursor, b: Cursor): boolean => a.lap > b.lap || (a.lap === b.lap && a.r > b.r);

/** Cursors by track, then by placement: one track nested in two places is two runs of events. */
type Cursors = Map<EventTrack, Map<string, Cursor>>;

/** Names a placement of a track by the root time it starts at, counting the ones a scan already met there: a
 *  placement is the same one from scan to scan while the tree around it is, wherever an edit makes it stop. */
function placeKey(scanned: Map<string, Cursor> | undefined, base: string): string {
  let key = base;
  for (let n = 1; scanned?.has(key); n += 1) key = `${base}#${n}`;
  return key;
}

function placesOf(cursors: Cursors, track: EventTrack): Map<string, Cursor> {
  let placed = cursors.get(track);
  if (!placed) cursors.set(track, placed = new Map());
  return placed;
}

/** Moves every cursor past `at` back to it. */
function pullBack(cursors: Cursors, at: Cursor): void {
  for (const placed of cursors.values()) {
    for (const [from, c] of placed) if (isAfter(c, at)) placed.set(from, at);
  }
}

/** Books `ev` for `when`, answering its stop handle, if any. */
export function bookEvent(ev: TimelineEvent, when: number): EventBookingHandle | undefined {
  try {
    return ev.book?.(when) ?? undefined;
  } catch (err) {
    console.error('timeline: book threw', err);
    return undefined;
  }
}

/** A placement's events where the scan does not read them off the track: a retimed pass's, crossed where it runs. */
interface Placed { key: string; events: readonly PlacedEvent[] }

type Scan = (track: EventTrack, at: number, begin: number, end: number, placed?: Placed) => void;

/** Calls `scan` for each event track in `tracks` that books ahead, with the root time it is placed at and the root
 *  times its events count between, where it and every parent exist. A retimed nested timeline's events are placed
 *  pass by pass, for the passes it plays in `spans` of root time; one retimed inside another fires as it is crossed. */
function visitPlacements(
  tracks: Track[], at: number, begin: number, end: number, spans: readonly (readonly [number, number])[], scan: Scan,
): void {
  for (const track of tracks) {
    if (track.kind === 'event') scan(track, at, begin, end);
    else if (track.kind === 'timeline') {
      const [lo, hi] = windowSpan(track);
      const from = at + track.at;
      const b = Math.max(begin, at + lo);
      if (!retimed(track)) {
        visitPlacements(track.timeline.tracks, from, b, endWithin(Math.min(end, at + hi), from, track.timeline), spans, scan);
        continue;
      }
      const e = Math.min(end, at + hi);
      const near = spans.map(([s0, s1]) => [Math.max(s0, b) - from, Math.min(s1, e) - from] as const);
      for (const p of passPlacements(track, near, windowSpan)) scan(p.track, from, b, e, { key: p.key, events: p.events });
    }
  }
}

/** Root times a retimed pass is laid out over: from where the last scan stood to the horizon, and on into the next lap. */
function spansAhead(start: Cursor, lap: number, lastLap: number, horizon: number, duration: number): [number, number][] {
  const spans: [number, number][] = [[start.lap === lap ? start.r : -Infinity, Math.min(horizon, duration)]];
  if (horizon > duration && lastLap > lap) spans.push([-Infinity, horizon - duration]);
  return spans;
}

export function createBooker(opts: EventBooking, host: BookerHost): Booker {
  const lookahead = opts.lookahead ?? 100;
  const maxLate = opts.maxLate ?? Infinity;
  // Rebuilt each scan from the placements it meets, so a track an edit removed or moved leaves none behind.
  let cursors: Cursors = new Map();
  let scanned: Cursors = new Map();
  // Where a track first met starts from: the playhead the last scan reached, as firing does.
  let start: Cursor = { lap: 0, r: -Infinity };
  let bookings: Booking[] = [];
  const clock = createClockEstimate();

  const playheadCursor = (): Cursor => ({ lap: host.lap(), r: host.playhead() });

  const unwrapped = (b: { lap: number; r: number }): number =>
    lapsOf(b.lap - host.lap(), host.duration()) + b.r;

  const ahead = (b: Booking): boolean => isAfter(b, playheadCursor());

  /** Moves every cursor past the playhead back to it, so the next scan starts where the playhead stands. */
  const rewind = (): void => {
    const at = playheadCursor();
    pullBack(cursors, at);
    if (isAfter(start, at)) start = at;
  };

  const stopWhere = (now: number, pred: (b: Booking) => boolean): void => {
    bookings = bookings.filter((b) => {
      if (!b.handle || b.when <= now || !ahead(b) || !pred(b)) return true;
      try { b.handle.stop(); } catch (err) { console.error('timeline: booking stop threw', err); }
      return false;
    });
    // Back to the playhead, not to each retracted booking: whatever still
    // stands is skipped by identity, and an edit may have added events behind
    // the cursor that only a rescan finds.
    rewind();
  };

  const scanTrack = (track: EventTrack, at: number, begin: number, end: number, placed: Placed | undefined, horizon: number, lastLap: number, now: number, scale: number): void => {
    const lap = host.lap();
    const duration = host.duration();
    const playhead = host.playhead();
    const events: readonly { t: number }[] = placed ? placed.events : track.events;
    const eventAt = (j: number): TimelineEvent => (placed ? placed.events[j].event : track.events[j]);
    const place = placeKey(scanned.get(track), placed ? `${at}/${placed.key}` : `${at}`);
    let c = cursors.get(track)?.get(place) ?? start;
    for (;;) {
      const lapStart = lapsOf(c.lap - lap, duration);
      if (lapStart > horizon) break;
      const i = Math.max((c.open ? firstAtOrAfter : firstAfter)(events, c.r, at), firstAtOrAfter(events, begin, at));
      if (i >= events.length || at + events[i].t > Math.min(duration, end)) {
        if (c.lap >= lastLap) break;
        // A frame that skipped whole laps books the outgoing lap's tail and
        // nothing of the laps in between, as crossings do.
        c = { lap: Math.max(c.lap + 1, lap), r: -Infinity };
        continue;
      }
      const r = at + events[i].t;
      const u = lapStart + r;
      if (u > horizon) break;
      c = { lap: c.lap, r };
      for (let j = i; j < events.length && at + events[j].t === r; j += 1) {
        const ev = eventAt(j);
        const same = (b: Booking): boolean => b.event === ev && b.lap === c.lap && b.r === r && b.track === track && b.place === place;
        if (!ev.book || bookings.some(same) || (playhead - u) / scale > maxLate) continue;
        const when = clock.whenFor(u, playhead, scale, now);
        bookings.push({ event: ev, track, place, lap: c.lap, r, from: { lap, r: playhead }, when, handle: bookEvent(ev, when) });
      }
    }
    placesOf(scanned, track).set(place, c);
  };

  return {
    tick(virtualNow, scale) {
      const now = opts.clock.now();
      bookings = bookings.filter(ahead);
      if (!(scale > 0)) {
        // Crossings between where the playhead stood and where it went back to are played again going forward.
        const was = start;
        if (clock.halt()) stopWhere(now, () => true);
        else rewind();
        bookings = bookings.filter((b) => isAfter(b, was));
        return;
      }

      const moved = clock.follow(now, virtualNow, scale);
      const playhead = host.playhead();
      if (moved) {
        stopWhere(now, (b) => Math.abs(clock.whenFor(unwrapped(b), playhead, scale, now) - b.when) > RETIME_MS);
      }

      const duration = host.duration();
      const lastLap = host.lap() + (duration > 0 ? host.lapsLeft() : 0);
      scanned = new Map();
      const horizon = playhead + lookahead * scale;
      const spans = spansAhead(start, host.lap(), lastLap, horizon, duration);
      visitPlacements(host.tracks(), 0, -Infinity, Infinity, spans, (track, at, begin, end, placed) =>
        scanTrack(track, at, begin, end, placed, horizon, lastLap, now, scale));
      cursors = scanned;
      const reached = playheadCursor();
      if (isAfter(reached, start)) start = reached;
    },
    retract() {
      // What stands still ahead of the playhead is a crossing not yet played, which a seek must not book twice.
      bookings = bookings.filter(ahead);
      stopWhere(opts.clock.now(), () => true);
    },
    seek() {
      const landed = playheadCursor();
      // Booked from ahead of where the seek landed: playing forward crosses it again. One booked from at or behind
      // the landing is the same crossing still to come, and stands (retract stopped any that could be stopped).
      bookings = bookings.filter((b) => !isAfter(b.from, landed));
      cursors.clear();
      start = { ...landed, open: true };
    },
    rearm() {
      clock.rearm();
    },
  };
}
