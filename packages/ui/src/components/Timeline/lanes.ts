import type { EventTrack, SampledTrack, TimelineTrack, Track } from '@weasel-js/animator';
import { nestedMap, passSpan, RULER_TIME, rulerSpan, runOf, toRuler, type RulerMap } from './rulerMap';
import { ROUNDING_MS, type TimeWindow } from './timeScale';

export interface LaneRow {
  /** The dotted index path, unique among the rows. */
  key: string;
  /** What the row folds by: each timeline's label down to it, or its kind for one with none, told apart from siblings
   *  of its kind sharing that by an ordinal. A track keeps its fold from one track list to the next, whether or not its
   *  row was drawn; one put in the place of a track now gone, or else of its name, takes that track's; and any other takes
   *  the first that no sibling keeps. So a track inserted or removed beside it from outside, or an edit of its own, leaves it open or shut,
   *  and one object in several places has a fold in each. With `kind`, it tells a row from the rest. */
  fold: string;
  /** Index path into the track tree, outermost first. */
  path: number[];
  track: Track;
  label: string;
  /** Nesting depth; 0 for a top-level track. */
  depth: number;
  /** Where the row's own times sit on the ruler, through every timeline around it: their `at`, `rate`, and `remap`,
   *  over the first pass of each. */
  map: RulerMap;
  /** Where, on the ruler, the timelines around this row start playing it: the latest of their starts and windows' in
   *  points, `-Infinity` at the top level. A key before it plays in no pass drawn, nor one at it when `startOpen`. */
  start: number;
  /** Where, on the ruler, the timelines around this row stop playing it: the soonest end of their first passes and
   *  windows' out points. `Infinity` when none is cut: one with neither a duration nor a remap ends with its last key.
   *  A key past it plays in no pass drawn, nor one at it when `endOpen`. */
  end: number;
  /** Whether `start`, or `end`, is itself unplayed: a window's out point, which lies at `start` under a timeline played
   *  backward. A window's in point plays, as either end of a pass does. */
  startOpen: boolean;
  endOpen: boolean;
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
 *  timelines. `expanded` holds the `fold` of each open nested row; `folds` is the {@link foldsOf} of `tracks`. */
export function buildLanes(
  tracks: readonly Track[],
  expanded: ReadonlySet<string>,
  folds: Folds = foldsOf(tracks),
): LaneRow[] {
  const out: LaneRow[] = [];
  const walk = (list: Folds, path: number[], depth: number, at: Placing): void => {
    list.forEach(({ track, fold, inner }, i) => {
      const nextPath = [...path, i];
      out.push({
        key: nextPath.join('.'),
        fold,
        path: nextPath,
        track,
        label: track.label ?? `${track.kind} ${i}`,
        depth,
        ...at,
        kind: track.kind,
        numeric: isNumeric(track),
      });
      if (track.kind === 'timeline' && expanded.has(fold)) {
        walk(inner, nextPath, depth + 1, placeInside(track, at));
      }
    });
  };
  walk(folds, [], 0, TOP);
  return out;
}

/** One track's fold, and those of the tracks inside it. */
export interface Fold {
  track: Track;
  fold: string;
  inner: Folds;
}

/** Every track's fold, in the shape of the track tree, a closed timeline's included. */
export type Folds = readonly Fold[];

/** The folds of `tracks`, for {@link buildLanes}, each track keeping the one `prior` gave it as {@link LaneRow.fold}
 *  says. `keep` hears each timeline's fold carried over from `prior`: one it does not hear belongs to a track that has
 *  left, though a new track may since have taken the name. */
export function foldsOf(tracks: readonly Track[], prior: Folds = [], keep?: (fold: string) => void): Folds {
  const walk = (list: readonly Track[], was: Folds, prefix: string): Folds => {
    const from = carriedFrom(list, was, prefix);
    const taken = new Set(from.flatMap((slot, i) => (slot === undefined ? [] : `${list[i]!.kind}:${was[slot]!.fold}`)));
    return list.map((track, i) => {
      const slot = from[i];
      const old = slot === undefined ? undefined : was[slot]!;
      const fold = old?.fold ?? freeFold(track, prefix, taken);
      if (track.kind !== 'timeline') return { track, fold, inner: [] };
      if (old) keep?.(fold);
      return { track, fold, inner: walk(track.timeline.tracks, old?.inner ?? [], `${fold}/`) };
    });
  };
  return walk(tracks, prior, '');
}

/** Which of the siblings `was` each of `list` carries on from, by index: the same object, one that stands in several
 *  places in the order it stands in them while it stands in as many, else first where it already stood; or, for an
 *  object not seen before, one that has left the same place, as an edit puts a new object in a track's place, else the
 *  first of its name that has left, for an owner that copies its tracks as it inserts one. */
function carriedFrom(list: readonly Track[], was: Folds, prefix: string): (number | undefined)[] {
  const places = (items: readonly Track[]): Map<Track, number[]> => {
    const at = new Map<Track, number[]>();
    items.forEach((track, i) => { const own = at.get(track); if (own) own.push(i); else at.set(track, [i]); });
    return at;
  };
  const from = new Array<number | undefined>(list.length).fill(undefined);
  const carried = new Set<number>();
  const carry = (i: number, slot: number | undefined): void => {
    if (slot === undefined || carried.has(slot) || !isFoldOf(was[slot]!.fold, prefix + foldName(list[i]!))) return;
    from[i] = slot;
    carried.add(slot);
  };
  const before = places(was.map((f) => f.track));
  for (const [track, own] of places(list)) {
    let [now, slots] = [own, before.get(track) ?? []];
    if (now.length !== slots.length) {
      const still = new Set(now.filter((i) => was[i]?.track === track));
      for (const i of still) carry(i, i);
      [now, slots] = [now, slots].map((all) => all.filter((i) => !still.has(i))) as [number[], number[]];
    }
    now.forEach((i, n) => carry(i, slots[n]));
  }
  list.forEach((track, i) => { if (from[i] === undefined && was[i]?.track.kind === track.kind) carry(i, i); });
  list.forEach((track, i) => {
    was.forEach((old, slot) => { if (from[i] === undefined && old.track.kind === track.kind) carry(i, slot); });
  });
  return from;
}

/** The first of `track`'s folds under `prefix` that no sibling of its kind has in `taken`, which it is added to. */
function freeFold(track: Track, prefix: string, taken: Set<string>): string {
  const base = prefix + foldName(track);
  let fold = base;
  for (let n = 1; taken.has(`${track.kind}:${fold}`); n++) fold = `${base}#${n}`;
  taken.add(`${track.kind}:${fold}`);
  return fold;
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

/** Where a row sits on the ruler, and the stretch of it the timelines around it play it over. */
type Placing = PlayedSpan & Pick<LaneRow, 'map'>;

/** A stretch of the ruler that plays, and whether each end of it is left out. */
type PlayedSpan = Pick<LaneRow, 'start' | 'end' | 'startOpen' | 'endOpen'>;

const TOP: Placing = { map: RULER_TIME, start: -Infinity, end: Infinity, startOpen: false, endOpen: false };

/** What `a` and `b` both play. Where an end of each is at one time, either leaving it out leaves it out. */
function bothPlay(a: PlayedSpan, b: PlayedSpan): PlayedSpan {
  const [start, end] = [Math.max(a.start, b.start), Math.min(a.end, b.end)];
  return {
    start,
    end,
    startOpen: [a, b].some((s) => s.startOpen && s.start >= start - ROUNDING_MS),
    endOpen: [a, b].some((s) => s.endOpen && s.end <= end + ROUNDING_MS),
  };
}

/** The ruler times a key plays between, either included, on a row that plays over `span`: a rounding error past an end
 *  it plays, or short of one it leaves out. */
export function playedWindow(span: PlayedSpan): TimeWindow {
  return {
    from: span.start + (span.startOpen ? ROUNDING_MS : -ROUNDING_MS),
    to: span.end + (span.endOpen ? -ROUNDING_MS : ROUNDING_MS),
  };
}

/** What of the ruler `track`'s own window and the timelines around it leave it, the window being in the parent's time. */
function shownSpan(track: TimelineTrack, at: Placing): PlayedSpan {
  if (!track.window) return at;
  const [start, end] = rulerSpan(at.map, ...track.window);
  const backward = at.map.scale < 0;
  return bothPlay(at, { start, end, startOpen: backward, endOpen: !backward });
}

/** Where the rows inside `track` sit, its own row at `at`. */
function placeInside(track: TimelineTrack, at: Placing): Placing {
  const run = runOf(track);
  const map = nestedMap(at.map, track, run);
  const [start, end] = passSpan(map, track, run);
  return { map, ...bothPlay(shownSpan(track, at), { start, end, startOpen: false, endOpen: false }) };
}

/** A nested timeline's run on the ruler, every pass of it, cut to its window and to where the timelines around its
 *  `row` play it. */
export function nestedSpan(row: Placing & Pick<LaneRow, 'track'>): [number, number] | null {
  const { track, map } = row;
  if (track.kind !== 'timeline') return null;
  const [from, to] = rulerSpan(map, track.at, track.at + runOf(track).length);
  const { start, end } = shownSpan(track, row);
  return [Math.max(from, start), Math.min(to, end)];
}

/** The least a ruler spans for an animation with no end, in ms. */
const UNBOUNDED_FLOOR_MS = 1000;

/** How far the ruler reaches for an animation `duration` long: its duration, or for one with no finite end, no less
 *  than a second, its last key or event on the ruler, and the end of each nested timeline's run, every pass counted.
 *  Both are cut to where the timelines around them stop playing. A timeline that loops for good, with nothing to cut
 *  it, adds no end, only its first pass's keys. */
export function rulerExtent(tracks: readonly Track[], duration: number): number {
  if (Number.isFinite(duration)) return duration;
  const last = (list: readonly Track[], at: Placing): number => {
    let most = 0;
    for (const track of list) {
      if (track.kind === 'timeline') {
        const [, end] = nestedSpan({ track, ...at })!;
        most = Math.max(most, Number.isFinite(end) ? end : 0, last(track.timeline.tracks, placeInside(track, at)));
      } else {
        for (const { t } of track.kind === 'sampled' ? track.keys : track.events) {
          const ms = Math.min(at.end, toRuler(at.map, t));
          if (Number.isFinite(ms)) most = Math.max(most, ms);
        }
      }
    }
    return most;
  };
  return Math.max(UNBOUNDED_FLOOR_MS, last(tracks, TOP));
}
