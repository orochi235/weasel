import type { Track } from '@weasel-js/animator';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { trackAtPath } from './lanes';
import { entriesOf, samePath, type KeySelection } from './keys';

/** A key or event crossing as it stood in `tracks` when something took hold of it: a selection, or a drag. */
export interface HeldKey {
  tracks: readonly Track[];
  sel: KeySelection;
}

type Path = readonly number[];
type Entry = { readonly t: number } & Readonly<Record<string, unknown>>;

const entryAt = (tracks: readonly Track[], { trackPath, keyIndex }: KeySelection): Entry | undefined =>
  entriesOf(trackAtPath(tracks, trackPath))?.[keyIndex] as Entry | undefined;

/** The place of a key as one path: its track's, then its index. */
const placeOf = ({ trackPath, keyIndex }: KeySelection): Path => [...trackPath, keyIndex];

/** The path of each track `test` passes, in tree order. */
function tracksWhere(tracks: readonly Track[], test: (track: Track) => boolean, path: Path = []): Path[] {
  return tracks.flatMap((track, i) => {
    const own = [...path, i];
    const inner = track.kind === 'timeline' ? tracksWhere(track.timeline.tracks, test, own) : [];
    return test(track) ? [own, ...inner] : inner;
  });
}

/** The {@link placeOf} of each key or crossing `test` passes, in tree order. */
function entriesWhere(tracks: readonly Track[], test: (entry: Entry) => boolean): Path[] {
  return tracksWhere(tracks, () => true).flatMap((path) =>
    (entriesOf(trackAtPath(tracks, path)) ?? []).flatMap((entry, i) => (test(entry as Entry) ? [[...path, i]] : [])));
}

/** Where the object at `at` among the places `had` stands among `now`, `near` being where to look first; `undefined` once
 *  it is gone, though the same object may still stand in the places it shared. One standing in as many places as before
 *  is taken to have kept its order among them. */
function followed(had: readonly Path[], at: Path, now: readonly Path[], near: Path): Path | undefined {
  if (now.length === had.length) return now[had.findIndex((p) => samePath(p, at))];
  const isIn = (all: readonly Path[], place: Path): boolean => all.some((p) => samePath(p, place));
  if (isIn(now, near)) return near;
  return now.length > had.length ? now.find((p) => !isIn(had, p)) : undefined;
}

/** The path in `list` of the track object `held` is on. */
export function trackPathIn(held: HeldKey, list: readonly Track[], near: Path = held.sel.trackPath): Path | undefined {
  const track = trackAtPath(held.tracks, held.sel.trackPath);
  if (!track) return undefined;
  const places = (tracks: readonly Track[]) => tracksWhere(tracks, (t) => t === track);
  return followed(places(held.tracks), held.sel.trackPath, places(list), near);
}

/** Where in `list` the entry object `held` is of now stands. */
export function entryIn(held: HeldKey, list: readonly Track[], near: KeySelection = held.sel): KeySelection | undefined {
  const entry = entryAt(held.tracks, held.sel);
  if (!entry) return undefined;
  const places = (tracks: readonly Track[]) => entriesWhere(tracks, (e) => e === entry);
  const place = followed(places(held.tracks), placeOf(held.sel), places(list), placeOf(near));
  return place && { trackPath: place.slice(0, -1), keyIndex: place.at(-1)! };
}

type Fields = Readonly<Record<string, unknown>>;

/** Whether a callback of `was` is no longer on `now`, but on another than those it was on before, as `count` counts what
 *  has it before and now. One found nowhere was rebuilt inline, and says nothing. */
const callbackLeft = (was: object, now: object, count: (has: (thing: object) => boolean) => [number, number]): boolean =>
  Object.entries(was).some(([name, value]) => {
    const has = (thing: object): boolean => getOwn(thing as Fields, name) === value;
    if (typeof value !== 'function' || has(now)) return false;
    const [before, after] = count(has);
    return after >= before;
  });

/** Whether `now` may be a copy of `was`: its kind, label, what it animates, and key or event times, with the values and
 *  easings of those sharing a time, which a reorder among them would otherwise leave unseen. `but` is an entry left out. */
function alike(was: Track, now: Track, but: number | undefined): boolean {
  if (was.kind !== now.kind || was.label !== now.label) return false;
  if (was.kind === 'sampled' && now.kind === 'sampled' && (was.target !== now.target || was.targetName !== now.targetName)) return false;
  const [before, after] = [was, now].map((track) => (entriesOf(track) ?? []) as readonly Entry[]) as [readonly Entry[], readonly Entry[]];
  return before.length === after.length && before.every((e, i) => {
    const other = after[i]!;
    if (i === but) return true;
    if (e.t !== other.t) return false;
    const tied = before[i - 1]?.t === e.t || before[i + 1]?.t === e.t;
    if (!tied || e.value === other.value) return !tied || deepEqual(e.easing, other.easing);
    // Its own value object, now on another key sharing the time, is a reorder though the two are equal.
    const left = typeof e.value === 'object' && after.some((o) => o.t === e.t && o.value === e.value);
    return !left && deepEqual(e.value, other.value) && deepEqual(e.easing, other.easing);
  });
}

/**
 * Whether the track at `sel` in `list` is a copy of the one `held` is on, for an owner that copied it, so the object
 * itself is gone. It has to be {@link alike}, and nothing may say the held one went elsewhere: a callback of its own now
 * on another track or entry, or, where a value here has changed, an unchanged copy now somewhere else. `retimed` leaves
 * out the held entry's own time, for an edit that changes it.
 */
export function isCopy(held: HeldKey, list: readonly Track[], sel: KeySelection, retimed = false): boolean {
  const was = trackAtPath(held.tracks, held.sel.trackPath);
  const now = trackAtPath(list, sel.trackPath);
  if (!was || !now || !alike(was, now, retimed ? held.sel.keyIndex : undefined)) return false;
  const both = (places: (tracks: readonly Track[]) => readonly Path[]): [number, number] => [places(held.tracks).length, places(list).length];
  if (callbackLeft(was, now, (has) => both((tracks) => tracksWhere(tracks, has)))) return false;
  const [entry, other] = [entryAt(held.tracks, held.sel), entryAt(list, sel)];
  if (entry && other && callbackLeft(entry, other, (has) => both((tracks) => entriesWhere(tracks, has)))) return false;
  const unchanged = (track: Track): boolean => alike(was, track, undefined) && deepEqual(entriesOf(was), entriesOf(track));
  if (unchanged(now)) return true;
  const [before, after] = both((tracks) => tracksWhere(tracks, unchanged));
  return after < before;
}

/**
 * Whether the key `held` is of is still the one at its place in `list`. Its track's object or its own, found, settles it:
 * at another place, the key has moved and this is another. Otherwise its owner copied the track, and it is the key while
 * the track there {@link isCopy}, so an edit of a value alone leaves it.
 */
export function isStillAt(held: HeldKey, list: readonly Track[]): boolean {
  const { tracks, sel } = held;
  if (tracks === list) return true;
  if (!trackAtPath(tracks, sel.trackPath)) return !trackAtPath(list, sel.trackPath);
  const path = trackPathIn(held, list);
  if (path) return samePath(path, sel.trackPath);
  const place = entryIn(held, list);
  return (!place || samePath(placeOf(place), placeOf(sel))) && isCopy(held, list, sel);
}

/** Whether `entry` can be the key `held` is of with an edit of `fields` under way: where either has an `id`, it has the
 *  same; otherwise it agrees in those fields, or in all the others it has. One with no others agrees in one of those. One
 *  that agrees in neither is another key. */
export function mayBe(held: HeldKey, entry: object, fields: readonly string[]): boolean {
  const was: Fields = entryAt(held.tracks, held.sel) ?? {};
  const now = entry as Fields;
  // A key that names itself is the one with its id, and no other.
  if (getOwn(was, 'id') !== undefined || getOwn(now, 'id') !== undefined) return getOwn(was, 'id') === getOwn(now, 'id');
  const same = (f: string): boolean => deepEqual(getOwn(was, f), getOwn(now, f));
  const others = [...new Set([...Object.keys(was), ...Object.keys(now)])]
    .filter((f) => !fields.includes(f) && (getOwn(was, f) !== undefined || getOwn(now, f) !== undefined));
  return fields.every(same) || (others.length > 0 ? others.every(same) : fields.some(same));
}
