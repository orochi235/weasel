import { nestedLength } from './length';
import { passesIn, passRuns, retimed } from './nestedClock';
import type { EventTrack, TimelineEvent, TimelineTrack, Track } from './types';

/** An event placed where its track is crossed: `t` in ms past the placement's `at` on the parent's clock. */
export interface PlacedEvent { t: number; event: TimelineEvent }

/** One event track's events in one pass of a retimed nested timeline. `key` names the run apart from the
 *  track's other placements. */
export interface PassPlacement { track: EventTrack; key: string; events: PlacedEvent[] }

/** The most passes one scan lays out ahead of one retimed timeline: a loop of tiny passes stops there. */
const MAX_PASSES = 256;

/** The book-ahead events under `tracks` with their times on the nested clock, down through nested timelines that are
 *  not retimed; one retimed again books as it is crossed. `lo` and `hi` bound where the tracks exist on that clock. */
function eventsUnder(
  tracks: readonly Track[], offset: number, lo: number, hi: number,
  out: { track: EventTrack; offset: number; lo: number; hi: number }[],
  windowSpan: (track: TimelineTrack) => readonly [number, number],
): void {
  for (const track of tracks) {
    if (track.kind === 'event') {
      if (track.events.some((e) => e.book)) out.push({ track, offset, lo, hi });
    } else if (track.kind === 'timeline' && !retimed(track)) {
      const [wlo, whi] = windowSpan(track);
      const at = offset + track.at;
      eventsUnder(track.timeline.tracks, at, Math.max(lo, offset + wlo), Math.min(hi, offset + whi, at + nestedLength(track.timeline)), out, windowSpan);
    }
  }
}

/** The passes of retimed `track` that play between `from` and `to` ms past its `at` on its parent's clock. */
function passesBetween(track: TimelineTrack, from: number, to: number): number[] {
  const { length, count } = passesIn(track);
  if (!(length > 0) || !(to >= Math.max(0, from))) return [];
  const first = Math.max(0, Math.floor(Math.max(0, from) / length));
  const last = Math.min(Math.ceil(count) - 1, Math.floor(to / length), first + MAX_PASSES - 1);
  const out: number[] = [];
  for (let p = first; p <= last; p += 1) out.push(p);
  return out;
}

/**
 * The book-ahead events of retimed nested timeline `track` in the passes it plays between `spans` (ms past its `at`
 * on its parent's clock), each event placed where its pass crosses it, as event firing places it.
 */
export function passPlacements(
  track: TimelineTrack, spans: readonly (readonly [number, number])[],
  windowSpan: (track: TimelineTrack) => readonly [number, number],
): PassPlacement[] {
  const passes = new Set<number>();
  for (const [from, to] of spans) for (const p of passesBetween(track, from, to)) passes.add(p);
  if (passes.size === 0) return [];
  const under: Parameters<typeof eventsUnder>[4] = [];
  eventsUnder(track.timeline.tracks, 0, -Infinity, Infinity, under, windowSpan);
  const out: PassPlacement[] = [];
  for (const p of [...passes].sort((a, b) => a - b)) {
    const runs = passRuns(track, p);
    if (runs.length === 0) continue;
    for (const { track: events, offset, lo, hi } of under) {
      const placed: PlacedEvent[] = [];
      // Run by run, so they come in the order the pass crosses them: an event a turned-back clock meets twice is twice here.
      for (const run of runs) {
        for (const event of events.events) {
          const t = event.t + offset;
          if (!event.book || t < lo || t > hi || (run.opens ? t < run.from : t <= run.from) || t > run.to) continue;
          placed.push({ t: run.parentAt(t), event });
        }
      }
      if (placed.length > 0) out.push({ track: events, key: `${offset}~${p}`, events: placed });
    }
  }
  return out;
}
