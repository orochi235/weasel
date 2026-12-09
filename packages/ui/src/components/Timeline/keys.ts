import type { EasingSpec } from '@weasel-js/geom';
import { sampleTrack, type EventTrack, type Keyframe, type SampledTrack, type TimelineTrack, type Track } from '@weasel-js/animator';
import { sameList } from '@weasel-js/registry';
import { trackAtPath } from './lanes';

/** One keyframe, addressed by its track's place in the tree and its index in that track's `keys`. */
export interface KeySelection {
  /** Index path into the track tree, outermost first — a `LaneRow.path`. A
   *  top-level track is `[i]`; a track inside the nested timeline at `i` is
   *  `[i, j]`. */
  trackPath: readonly number[];
  keyIndex: number;
}

export interface KeyEdit {
  tracks: Track[];
  selection: KeySelection | null;
}

/** True when two index paths address the same track. */
export const samePath: (a: readonly number[], b: readonly number[]) => boolean = sameList;

/** Shallow-clone one track, replacing only its key list. `onTick`, `fire`,
 *  `interpolate` and `interpolator` survive as references, which is what lets a
 *  running timeline take an edited track without rewiring. */
function withKeys(track: Track, keys: Keyframe<unknown>[]): Track {
  return { ...(track as SampledTrack<unknown>), keys } as Track;
}

function withEvents(track: Track, events: EventTrack['events']): Track {
  return { ...(track as EventTrack), events } as Track;
}

/** Replace the track at `path`, cloning the timeline tracks along the way so
 *  the caller's tree is untouched at every level, not just the top. */
function replaceAtPath(tracks: readonly Track[], path: readonly number[], next: Track): Track[] {
  const out = tracks.slice();
  const [i, ...rest] = path;
  if (rest.length === 0) {
    out[i] = next;
    return out;
  }
  const parent = out[i];
  if (parent?.kind !== 'timeline') return out;
  const tt = parent as TimelineTrack;
  out[i] = {
    ...tt,
    timeline: { ...tt.timeline, tracks: replaceAtPath(tt.timeline.tracks, rest, next) },
  };
  return out;
}

/** The index path at which `tracks` holds `track` itself, trying `near` first; `undefined` when it holds it nowhere. */
export function pathOfTrack(tracks: readonly Track[], track: Track, near?: readonly number[]): number[] | undefined {
  if (near && trackAtPath(tracks, near) === track) return near.slice();
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i]!;
    if (t === track) return [i];
    const inner = t.kind === 'timeline' ? pathOfTrack(t.timeline.tracks, track) : undefined;
    if (inner) return [i, ...inner];
  }
  return undefined;
}

/** The time of the key or event crossing `sel` addresses, in its track's own time. */
export function keyTime(tracks: readonly Track[], sel: KeySelection): number | undefined {
  const track = trackAtPath(tracks, sel.trackPath);
  if (track?.kind === 'sampled') return (track as SampledTrack<unknown>).keys[sel.keyIndex]?.t;
  if (track?.kind === 'event') return (track as EventTrack).events[sel.keyIndex]?.t;
  return undefined;
}

/** Move a key or an event crossing to `toMs`, clamped at zero. `toMs` is in the
 *  addressed track's own time, not the ruler's — a nested track's keys are
 *  measured from its parent's `at`.
 *
 *  Re-sorts, and reports the moved entry's new index; one moved onto its own time stays where it was among entries
 *  sharing that time, and one given a `home` index lands there among them where that keeps the list sorted. An event
 *  track is binary-searched without sorting first, so a drag past a neighbour that left the list unsorted would skip
 *  events and raise nothing. */
export function moveKey(
  tracks: readonly Track[], sel: KeySelection, toMs: number, home?: number,
): KeyEdit {
  const track = trackAtPath(tracks, sel.trackPath);
  const t = Math.max(0, toMs);
  if (track?.kind === 'sampled') {
    const { list, keyIndex } = retimed((track as SampledTrack<unknown>).keys, sel.keyIndex, t, home);
    return { tracks: replaceAtPath(tracks, sel.trackPath, withKeys(track, list)), selection: { trackPath: sel.trackPath, keyIndex } };
  }
  if (track?.kind === 'event') {
    const { list, keyIndex } = retimed((track as EventTrack).events, sel.keyIndex, t, home);
    return { tracks: replaceAtPath(tracks, sel.trackPath, withEvents(track, list)), selection: { trackPath: sel.trackPath, keyIndex } };
  }
  return { tracks: tracks.slice(), selection: sel };
}

/** `list` with its entry at `i` moved to time `t`: at `home` where that keeps the list sorted, else where it was when
 *  `t` is its own time, else after every entry at or before `t`. */
function retimed<E extends { t: number }>(list: readonly E[], i: number, t: number, home?: number): { list: E[]; keyIndex: number } {
  const moved = { ...list[i]!, t };
  const rest = list.filter((_, j) => j !== i);
  const after = rest.findIndex((e) => e.t > t);
  const last = after === -1 ? rest.length : after;
  const first = rest.findIndex((e) => e.t >= t);
  const fits = (k: number | undefined): k is number => k !== undefined && k >= (first === -1 ? rest.length : first) && k <= last;
  const keyIndex = fits(home) ? home : list[i]!.t === t ? i : last;
  rest.splice(keyIndex, 0, moved);
  return { list: rest, keyIndex };
}

/** The keys of a sampled track or the crossings of an event track, and `undefined` for any other. */
export function entriesOf(track: Track | undefined): readonly { t: number }[] | undefined {
  return track?.kind === 'sampled' ? (track as SampledTrack<unknown>).keys : track?.kind === 'event' ? (track as EventTrack).events : undefined;
}

/** The index path at which `tracks` holds a track whose keys or crossings include `entry` itself, trying `near` first;
 *  `undefined` when none does. */
export function pathOfEntry(tracks: readonly Track[], entry: object, near?: readonly number[]): number[] | undefined {
  if (near && entriesOf(trackAtPath(tracks, near))?.includes(entry as { t: number })) return near.slice();
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i]!;
    if (entriesOf(t)?.includes(entry as { t: number })) return [i];
    const inner = t.kind === 'timeline' ? pathOfEntry(t.timeline.tracks, entry) : undefined;
    if (inner) return [i, ...inner];
  }
  return undefined;
}

/** What a key inserted on an empty sampled track takes, or `undefined` to insert none. */
export type KeySeed = (track: SampledTrack<unknown>, t: number) => unknown;

/** An empty track's first key: what `seed` gives, else its target's value, else 0 for a track that lerps its keys as
 *  numbers. One with its own `interpolate` or `interpolator` and no target has no value type to seed from. */
function emptySeed(st: SampledTrack<unknown>, t: number, seed?: KeySeed): { value: unknown } | undefined {
  if (seed) {
    const value = seed(st, t);
    return value === undefined ? undefined : { value };
  }
  if (st.target) return { value: st.target.read() };
  if (!st.interpolate && !st.interpolator) return { value: 0 };
  console.warn(`weasel: Timeline inserted no key on the empty track "${st.label ?? ''}", whose values it cannot guess. Pass \`seedKey\` to give one.`);
  return undefined;
}

/** Insert a key at `atMs`, seeded with whatever the track already reads there,
 *  so inserting alone leaves a linear stretch's motion as it was. An eased
 *  stretch runs its easing again over each side of the new key, which takes
 *  the easing of the key after it. An empty track seeds as `emptySeed` says; inserting none, the result's
 *  `selection` is `null`. */
export function insertKey(
  tracks: readonly Track[], trackPath: readonly number[], atMs: number, seed?: KeySeed,
): KeyEdit {
  const track = trackAtPath(tracks, trackPath);
  if (track?.kind !== 'sampled') return { tracks: tracks.slice(), selection: null };

  const st = track as SampledTrack<unknown>;
  const t = Math.max(0, atMs);
  const seeded = st.keys.length === 0 ? emptySeed(st, t, seed) : { value: sampleTrack(st, t) };
  if (!seeded) return { tracks: tracks.slice(), selection: null };
  const { value } = seeded;
  const keys = st.keys.slice();
  const at = keys.findIndex((k) => k.t > t);
  const keyIndex = at === -1 ? keys.length : at;
  const easing = keyIndex > 0 ? keys[keyIndex]?.easing : undefined;
  keys.splice(keyIndex, 0, easing === undefined ? { t, value } : { t, value, easing });
  return {
    tracks: replaceAtPath(tracks, trackPath, withKeys(track, keys)),
    selection: { trackPath, keyIndex },
  };
}

/** Remove a key, selecting the one before it, or the one after it when it was the first. */
export function deleteKey(tracks: readonly Track[], sel: KeySelection): KeyEdit {
  const track = trackAtPath(tracks, sel.trackPath);
  if (track?.kind !== 'sampled') return { tracks: tracks.slice(), selection: sel };

  const st = track as SampledTrack<unknown>;
  const keys = st.keys.filter((_, i) => i !== sel.keyIndex);
  return {
    tracks: replaceAtPath(tracks, sel.trackPath, withKeys(track, keys)),
    selection: keys.length === 0
      ? null
      : { trackPath: sel.trackPath, keyIndex: Math.max(0, sel.keyIndex - 1) },
  };
}

/** Set the easing shaping the approach INTO the selected key. */
export function setKeyEasing(
  tracks: readonly Track[], sel: KeySelection, easing: EasingSpec | undefined,
): Track[] {
  const track = trackAtPath(tracks, sel.trackPath);
  if (track?.kind !== 'sampled') return tracks.slice();

  const st = track as SampledTrack<unknown>;
  const keys = st.keys.slice();
  const { easing: _drop, ...rest } = keys[sel.keyIndex];
  keys[sel.keyIndex] = easing === undefined ? rest : { ...rest, easing };
  return replaceAtPath(tracks, sel.trackPath, withKeys(track, keys));
}

/** Replace a sampled track's whole key list, keeping its callbacks. */
export function setKeys(
  tracks: readonly Track[], trackPath: readonly number[], keys: readonly Keyframe<unknown>[],
): Track[] {
  const track = trackAtPath(tracks, trackPath);
  if (track?.kind !== 'sampled') return tracks.slice();
  return replaceAtPath(tracks, trackPath, withKeys(track, keys.slice()));
}

/** Set the selected key's value, leaving its time alone. */
export function setKeyValue(
  tracks: readonly Track[], sel: KeySelection, value: unknown,
): Track[] {
  const track = trackAtPath(tracks, sel.trackPath);
  if (track?.kind !== 'sampled') return tracks.slice();

  const st = track as SampledTrack<unknown>;
  const keys = st.keys.slice();
  keys[sel.keyIndex] = { ...keys[sel.keyIndex], value };
  return replaceAtPath(tracks, sel.trackPath, withKeys(track, keys));
}

/** Replace `list`'s contents with `next`'s, in place, one element at a time: a spread into `splice` meets the engine's
 *  limit on arguments for a long list. */
export function refill<T>(list: T[], next: readonly T[]): void {
  list.length = next.length;
  for (let i = 0; i < next.length; i++) list[i] = next[i]!;
}
