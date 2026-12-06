import { timelineEnd, type EventTrack, type NestedTimeline, type SampledTrack, type Track } from '@weasel-js/animator';

export interface LaneRow {
  /** The dotted index path, unique among the rows. */
  key: string;
  /** What the row folds by: each timeline's label down to it, or its kind for one with none, told apart from siblings
   *  of its kind sharing that by an ordinal. A track the last build saw keeps its fold, and one new to it takes the
   *  first that no seen sibling keeps, so a track inserted or removed beside it from outside leaves it open or shut. */
  fold: string;
  /** Index path into the track tree, outermost first. */
  path: number[];
  track: Track;
  label: string;
  /** Nesting depth; 0 for a top-level track. */
  depth: number;
  /** Accumulated `at` from every nested parent, in ms. A key drawn on this row
   *  sits at `offset + key.t` on the ruler. */
  offset: number;
  /** Where, on the ruler, the timelines around this row start playing it: the latest of their windows' in points,
   *  `-Infinity` when none has a window. A key before it never plays. */
  start: number;
  /** Where, on the ruler, the timelines around this row stop playing it: the soonest of their declared
   *  durations and windows' out points, `Infinity` when none declares either. A key past it never plays. */
  end: number;
  kind: Track['kind'];
  /** True only for a sampled track whose every key value is a number — the
   *  sole case where a value axis has an honest meaning. */
  numeric: boolean;
}

function isNumeric(track: Track): boolean {
  if (track.kind !== 'sampled') return false;
  const keys = (track as SampledTrack<unknown>).keys;
  return keys.length > 0 && keys.every((k) => typeof k.value === 'number');
}

/** Flatten the track tree to rows, descending only into expanded nested
 *  timelines. `expanded` holds the `fold` of each open nested row; `prior` is the last build's {@link foldsOf}. */
export function buildLanes(
  tracks: readonly Track[],
  expanded: ReadonlySet<string>,
  prior?: WeakMap<Track, string>,
): LaneRow[] {
  const out: LaneRow[] = [];
  const walk = (list: readonly Track[], path: number[], parent: string, depth: number, offset: number, start: number, end: number): void => {
    const folds = foldsIn(list, depth > 0 ? `${parent}/` : '', prior);
    list.forEach((track, i) => {
      const nextPath = [...path, i];
      const fold = folds[i]!;
      out.push({
        key: nextPath.join('.'),
        fold,
        path: nextPath,
        track,
        label: track.label ?? `${track.kind} ${i}`,
        depth,
        offset,
        start,
        end,
        kind: track.kind,
        numeric: isNumeric(track),
      });
      if (track.kind === 'timeline' && expanded.has(fold)) {
        const at = offset + track.at;
        // A window is in the parent's time, which starts at `offset` on the ruler.
        const [from, to] = track.window ?? [-Infinity, Infinity];
        walk(track.timeline.tracks, nextPath, fold, depth + 1, at, Math.max(start, offset + from),
          Math.min(end, offset + to, at + (declaredSpan(track.timeline) ?? Infinity)));
      }
    });
  };
  walk(tracks, [], '', 0, 0, -Infinity, Infinity);
  return out;
}

/** Each row's fold by its track, for the next {@link buildLanes}. */
export const foldsOf = (rows: readonly LaneRow[]): WeakMap<Track, string> => new WeakMap(rows.map((r) => [r.track, r.fold]));

/** The folds of a list of siblings under `prefix`: a track `prior` saw keeps its fold, and the rest take, in order, the
 *  first of their name's folds that no sibling of their kind holds. */
function foldsIn(list: readonly Track[], prefix: string, prior?: WeakMap<Track, string>): string[] {
  const taken = new Set<string>();
  const kept = list.map((track) => {
    const was = prior?.get(track);
    if (was === undefined || !isFoldOf(was, prefix + foldName(track)) || taken.has(`${track.kind}:${was}`)) return undefined;
    taken.add(`${track.kind}:${was}`);
    return was;
  });
  return list.map((track, i) => {
    if (kept[i] !== undefined) return kept[i];
    const base = prefix + foldName(track);
    let fold = base;
    for (let n = 1; taken.has(`${track.kind}:${fold}`); n++) fold = `${base}#${n}`;
    taken.add(`${track.kind}:${fold}`);
    return fold;
  });
}

/** Whether `fold` is `base` or `base` with an ordinal. */
const isFoldOf = (fold: string, base: string): boolean =>
  fold === base || (fold.startsWith(`${base}#`) && /^\d+$/.test(fold.slice(base.length + 1)));

/** A track's part of a fold, its label or else its kind, with the characters a fold joins by escaped. */
const foldName = (track: Track): string => (track.label === undefined ? `(${track.kind})` : track.label.replace(/[\\/#(]/g, '\\$&'));

/** The times of a row's keys or event crossings, in its own time; none for a nested timeline's row. */
export function rowTimes(row: LaneRow): number[] {
  if (row.kind === 'sampled') return (row.track as SampledTrack<unknown>).keys.map((k) => k.t);
  if (row.kind === 'event') return (row.track as EventTrack).events.map((e) => e.t);
  return [];
}

/** The track at an index path, or `undefined` when the path leaves the tree. */
export function trackAtPath(tracks: readonly Track[], path: readonly number[]): Track | undefined {
  let list: readonly Track[] = tracks;
  let found: Track | undefined;
  for (const i of path) {
    found = list[i];
    if (!found) return undefined;
    list = found.kind === 'timeline' ? found.timeline.tracks : [];
  }
  return found;
}

/** A stated duration as the ruler reads it: none below 0, and `NaN`, which the animator refuses, as 0 so an editor
 *  can still draw a timeline whose duration is mid-edit. */
const rulerLength = (duration: number): number => Math.max(0, duration) || 0;

/** A nested timeline's `duration` as the ruler reads it, or `undefined` when it declares none. */
function declaredSpan(timeline: NestedTimeline): number | undefined {
  return timeline.duration == null ? undefined : rulerLength(timeline.duration);
}

/** How long a nested timeline runs on the ruler: where the animator ends it, with a `NaN` duration read as 0. */
export function timelineSpan(timeline: NestedTimeline): number {
  return timelineEnd(timeline, rulerLength);
}

/** The least a ruler spans for an animation with no end, in ms. */
const UNBOUNDED_FLOOR_MS = 1000;

/** How far the ruler reaches for an animation `duration` long: its duration, or for one with no finite end, its last key
 *  or event time on the ruler, nested offsets applied, and no less than a second. */
export function rulerExtent(tracks: readonly Track[], duration: number): number {
  if (Number.isFinite(duration)) return duration;
  const last = (list: readonly Track[], offset: number): number => {
    let most = 0;
    for (const track of list) {
      if (track.kind === 'timeline') most = Math.max(most, last(track.timeline.tracks, offset + track.at));
      else {
        for (const { t } of track.kind === 'sampled' ? track.keys : track.events) if (Number.isFinite(offset + t)) most = Math.max(most, offset + t);
      }
    }
    return most;
  };
  return Math.max(UNBOUNDED_FLOOR_MS, last(tracks, 0));
}
