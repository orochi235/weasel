import { passesOf, remapLength, sourceAt } from '@msb235/blits';
import { lengthOf, nestedLength } from './length';
import { type ForwardStretch, forwardStretches } from './passClock';
import type { NestedTimeline, TimelineTrack, Track } from './types';

/** Reads a stated duration as a time: {@link lengthOf} unless a caller reads it otherwise. */
export type LengthReader = (duration: number) => number;

/** End time of a track: its last key/event, or where a nested timeline stops playing in its parent. */
export function trackEnd(track: Track, length: LengthReader = lengthOf): number {
  switch (track.kind) {
    case 'sampled': return track.keys.length ? track.keys[track.keys.length - 1].t : 0;
    case 'event': return track.events.length ? track.events[track.events.length - 1].t : 0;
    case 'timeline': {
      const end = track.at + extentOf(track, length);
      // Played to its out point, so what it shows is hidden there.
      const out = track.window?.[1];
      return out !== undefined && Number.isFinite(out) ? Math.max(end, out) : end;
    }
  }
}

/** How long tracks play: `explicit` read through `length` where given, else the latest of their ends. */
export function tracksEnd(tracks: Track[], explicit?: number, length: LengthReader = lengthOf): number {
  if (explicit != null) return length(explicit);
  let max = 0;
  for (const t of tracks) max = Math.max(max, trackEnd(t, length));
  return max;
}

/** Where a timeline ends: its `duration` read through `length` (default {@link lengthOf}), or with none, its last
 *  track's end, a nested timeline's taken from its own. */
export const timelineEnd = (timeline: NestedTimeline, length: LengthReader = lengthOf): number =>
  tracksEnd(timeline.tracks, timeline.duration, length);

/** Whether a nested timeline's clock is retimed against its parent's: a rate, a loop or a remap. */
export const retimed = (track: TimelineTrack): boolean =>
  (track.rate !== undefined && track.rate !== 1) || (track.loop !== undefined && track.loop !== false) || track.remap !== undefined;

/** One pass of a nested timeline, ms of its own clock before a remap: its duration, or its tracks' end. */
const ownLength = (track: TimelineTrack, length: LengthReader = lengthOf): number =>
  tracksEnd(track.timeline.tracks, track.timeline.duration, length);

/** How long one pass of a retimed nested timeline runs on its clock: its remap's length, or its own. */
function passLength(track: TimelineTrack, length: LengthReader = lengthOf): number {
  const own = ownLength(track, length);
  return track.remap ? remapLength(track.remap, own) : own;
}

/** How long a retimed nested timeline's clock runs over all its passes: endless for a loop for good. */
function runLength(track: TimelineTrack, length: LengthReader = lengthOf): number {
  const pass = passLength(track, length);
  const passes = passesOf(track.loop ?? false);
  return pass > 0 && Number.isFinite(passes) ? pass * passes : pass > 0 ? Infinity : 0;
}

/**
 * How long a nested timeline plays in its parent's time, from its `at`: its own length unretimed;
 * retimed, its passes at its rate, of which a loop for good counts one, since it does not
 * lengthen its parent. A rate of 0 holds its first frame for as long as its own length.
 */
export function extentOf(track: TimelineTrack, length: LengthReader = lengthOf): number {
  if (!retimed(track)) return ownLength(track, length);
  const rate = Math.abs(track.rate ?? 1);
  const run = runLength(track, length);
  const counted = Number.isFinite(run) ? run : passLength(track, length);
  return rate > 0 ? counted / rate : ownLength(track, length);
}

/** How a nested timeline plays in its parent's time, for a view that draws its keys where they play. */
export interface NestedRun {
  /** How long it plays from its `at`, every pass counted: `Infinity` for a loop for good. */
  length: number;
  /** Where its own clock starts the first pass it plays, and where it ends that pass. */
  from: number;
  to: number;
  /** How many ms of its own clock pass in one of its parent's, the clock taken as moving evenly through the pass
   *  whatever its remap's curve: below 0 where it runs backward, 0 where it stands still. */
  speed: number;
}

/** {@link NestedRun} of a nested timeline, its stated durations read through `length`. */
export function nestedRun(track: TimelineTrack, length: LengthReader = lengthOf): NestedRun {
  const rate = track.rate ?? 1;
  const own = ownLength(track, length);
  const pass = passLength(track, length);
  const remap = pass > 0 && Number.isFinite(pass) ? track.remap : undefined;
  const from = remap ? sourceAt(remap, 0, own, false) : 0;
  const to = remap ? sourceAt(remap, pass, own, false) : own;
  if (rate === 0) return { length: own, from, to: from, speed: 0 };
  const speed = remap ? (rate * (to - from)) / pass : rate;
  const played = runLength(track, length) / Math.abs(rate);
  return rate < 0 ? { length: played, from: to, to: from, speed } : { length: played, from, to, speed };
}

/**
 * Where a nested timeline's own clock stands when its parent's is `t` ms past the track's `at`: as
 * blits plays a voice cued with the track's `rate`, `loop` and `remap`. Unretimed, `t` held to its
 * `duration`. Below 0, its first frame; past its passes, its last. Played backward, at a rate below
 * 0, it starts at its end, as a blits voice does. Pure, so a nested timeline scrubs in any order.
 */
export function nestedTime(track: TimelineTrack, t: number): number {
  if (!retimed(track)) return Math.min(t, nestedLength(track.timeline));
  const rate = track.rate ?? 1;
  const run = runLength(track);
  if (rate < 0 && !Number.isFinite(run)) {
    throw new RangeError('timeline: a nested timeline played backward starts at its end, and one looping for good has none');
  }
  let e = rate < 0 ? run + t * rate : t * rate;
  if (!(e > 0)) e = 0;
  else if (e > run) e = run;
  const own = ownLength(track);
  if (!(own > 0) && !track.remap?.window) return 0;
  return sourceAt(track.remap ?? {}, e, own, track.loop ?? false);
}

/** A stretch of a nested timeline's own clock run forward through, crossed by its parent. */
export interface ForwardRun {
  /** Where the stretch starts and ends on the nested timeline's own clock. */
  from: number;
  to: number;
  /** Whether the crossing takes in its start. */
  opens: boolean;
  /** Where, in ms past the track's `at` on its parent's clock, it reaches `t` of its own clock. */
  parentAt(t: number): number;
}

/** Times on a pass nearer than this are one, since a curve is placed by halving. */
const SAME_MS = 1e-6;

/**
 * The runs over `stretches` of a pass `pass` ms long that crossing it from `lo` to `hi` makes, `opens` where the
 * crossing takes in what is at `lo`. A run that sets out from where the clock ran back to does not take in its start,
 * which the clock came to running back, firing nothing.
 */
function crossStretches(
  stretches: readonly ForwardStretch[], pass: number, lo: number, hi: number, opens: boolean,
  parentAt: (into: number) => number,
): ForwardRun[] {
  const out: ForwardRun[] = [];
  for (const s of stretches) {
    const [a, b] = s.at;
    const start = Math.max(lo, a);
    const end = Math.min(hi, b);
    if (end < start) continue;
    const jumps = a === b;
    // Set down partway through a hold, it stands on an event its clock came to before.
    const opened = opens && start === lo && !jumps && start - s.placeOf(s.sourceIn(start)) < SAME_MS;
    // Met at one time alone, it counts as a jump ahead on the way, or as where the crossing stands with the clock going
    // forward from there or at the pass's end.
    if (start === end && !(jumps ? a > lo : lo === hi && opened && (lo < b || b === pass))) continue;
    const from = jumps ? s.source[0] : s.sourceIn(start);
    const to = jumps ? s.source[1] : s.sourceIn(end);
    if (to > from || opened) out.push({ from, to, opens: opened, parentAt: (t) => parentAt(s.placeOf(t)) });
  }
  return out;
}

/**
 * The stretches of a nested timeline's own clock that its parent crossing from `from` to `to` ms past the track's `at`
 * runs forward through, in order: split where a loop starts over and where a remap's curve turns, so a long crossing
 * makes the runs that short ones over it do. With `open`, what is exactly at `from` counts as crossed. Where a pass
 * runs its clock back it contributes nothing, as backward playback fires nothing.
 */
export function forwardRuns(track: TimelineTrack, from: number, to: number, open = false): ForwardRun[] {
  const rate = track.rate ?? 1;
  if (!(rate > 0) || !(to >= from)) return [];
  const pass = passLength(track);
  const run = runLength(track);
  const a = Math.max(0, from * rate);
  const b = Math.min(run, to * rate);
  if (!(b >= a) || !(pass > 0)) return [];
  const stretches = forwardStretches(track.remap, ownLength(track));
  const out: ForwardRun[] = [];
  // The end of the run is its last pass's.
  const first = a >= run ? Math.ceil(run / pass) - 1 : Math.floor(a / pass);
  for (let p = first; p * pass <= b && p * pass < run; p += 1) {
    const start = p * pass;
    // The whole pass where it is crossed to its end, which the subtraction can round short of.
    const hi = b >= start + pass ? pass : b - start;
    // A pass that starts inside the crossing, the first one entered from before `at` included, is crossed from its very
    // start, so an event there fires.
    const enters = start > from * rate;
    out.push(...crossStretches(stretches, pass, Math.max(a, start) - start, hi, enters || open, (into) => (start + into) / rate));
  }
  return out;
}

/** How long one pass of a retimed nested timeline takes on its parent's clock, and how many it plays; 0 for one
 *  that plays none forward. */
export function passesIn(track: TimelineTrack): { length: number; count: number } {
  const rate = track.rate ?? 1;
  const pass = passLength(track);
  if (!(rate > 0) || !(pass > 0)) return { length: 0, count: 0 };
  return { length: pass / rate, count: runLength(track) / pass };
}

/** The runs pass `p` of a retimed nested timeline makes, crossed whole and from its start: none where its clock only
 *  runs back, or the pass never plays. */
export function passRuns(track: TimelineTrack, p: number): ForwardRun[] {
  const rate = track.rate ?? 1;
  const pass = passLength(track);
  const run = runLength(track);
  const start = p * pass;
  if (!(rate > 0) || !(pass > 0) || !(start < run) || p < 0) return [];
  const stretches = forwardStretches(track.remap, ownLength(track));
  return crossStretches(stretches, pass, 0, Math.min(pass, run - start), true, (into) => (start + into) / rate);
}
