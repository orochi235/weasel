import type { Target } from '../target';
import { each } from '../engine/table';
import type { HoldComposite } from '../targetTypes';
import { nestedTime } from './nestedClock';
import { sampleTrack } from './sampleTrack';
import type { SampledTrack, TimelineTrack, Track } from './types';

/** A targeted track's voice on its target. */
export interface TrackHold {
  /** Says the track's value changed since the frame read it. */
  touch(): void;
  /** Takes the voice off, committing what the target was showing when `commit`. */
  leave(commit: boolean): void;
}

/** How a timeline holds a target: the animator's seam, so a timeline knows nothing of voices. */
export type OpenTrackHold = (
  target: Target<unknown>,
  value: () => unknown,
  weight: () => number,
  axes?: readonly (number | string)[],
  /** True where `weight` answers the same throughout: the hold is then read only when touched. */
  fixed?: boolean,
  composite?: HoldComposite,
) => TrackHold;

/** A timeline's sampled tracks: sampled at the playhead, and held on the targets they name. */
export interface TrackSampler {
  /** Samples every sampled track at `t`, at any depth. */
  apply(tracks: Track[], t: number): void;
  /** After an edit: what sampling built from the keys is stale. */
  edited(): void;
  /** Lets go of every target, each committing what it was showing unless `commit` is false. */
  release(commit?: boolean): void;
}

/** What a hold was opened with: an edit that changes any of it reopens the hold. */
interface Opened {
  target: Target<unknown>;
  weight: SampledTrack<unknown>['weight'];
  axes: readonly (number | string)[] | undefined;
  composite: HoldComposite | undefined;
}

interface Held {
  hold: TrackHold | null;
  opened?: Opened;
  value: unknown;
  /** What the track's weight is where `value` was sampled, for one whose weight is keyed. */
  weight: number;
  /** Where the playhead last stood against the track's keys. */
  where: 'before' | 'inside' | 'after' | null;
  t: number;
  edit: number;
  pass: number;
}

const sameAxes = (a: readonly (number | string)[] | undefined, b: readonly (number | string)[] | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && a.length === b.length && a.every((x, i) => x === b[i]));

/** Which listing of `tracks[k]` in `tracks` it is, past the first: one track object listed twice is two runs. */
function occurrence(tracks: Track[], k: number): string {
  if (tracks.indexOf(tracks[k]) === k) return '';
  let n = 0;
  for (let i = 0; i < k; i += 1) if (tracks[i] === tracks[k]) n += 1;
  return `#${n}`;
}

/** Where the nested timeline track `tracks[k]` under `path` keeps its holds: by track object, so an edit elsewhere
 *  leaves it where it is, and by listing, so one object listed twice is two runs. */
function createNestedPaths(): (tracks: Track[], k: number, path: string) => string {
  const ids = new WeakMap<object, number>();
  let placed = 0;
  return (tracks, k, path) => {
    let id = ids.get(tracks[k]);
    if (id === undefined) {
      placed += 1;
      id = placed;
      ids.set(tracks[k], id);
    }
    return `${path}/${id}${occurrence(tracks, k)}`;
  };
}

function openHold(open: OpenTrackHold | undefined, st: SampledTrack<unknown>, h: Held): TrackHold {
  if (!open) throw new Error('timeline: a track with a `target` needs a timeline made by an animator');
  h.opened = { target: st.target!, weight: st.weight, axes: st.axes && [...st.axes], composite: st.composite };
  const w = st.weight ?? 1;
  if (typeof w === 'function') return open(st.target!, () => h.value, w, st.axes, false, st.composite);
  return open(st.target!, () => h.value, typeof w === 'number' ? () => w : () => h.weight, st.axes, true, st.composite);
}

const stale = (st: SampledTrack<unknown>, o: Opened): boolean =>
  o.target !== st.target || o.weight !== st.weight || !sameAxes(o.axes, st.axes) || o.composite !== st.composite;

/** A window's `shown` as a track keyed throughout, so it is held, let go and swept as a track is;
 *  the same track for a nested timeline until its `shown` changes. */
function createShownTracks(): (track: TimelineTrack) => SampledTrack<unknown> {
  const tracks = new WeakMap<TimelineTrack, SampledTrack<unknown>>();
  return (track) => {
    let st = tracks.get(track);
    if (!st || st.target !== track.shown) {
      st = { kind: 'sampled', keys: [{ t: -Infinity, value: 0 }, { t: Infinity, value: 0 }], target: track.shown as Target<unknown> };
      tracks.set(track, st);
    }
    return st;
  };
}

/** What samples a keyed weight at a time, its keys read through `cacheFor` as a track's own are. */
function createWeights(cacheFor: (track: object) => Map<number, (u: number) => unknown>): (st: SampledTrack<unknown>, t: number) => number {
  const tracks = new WeakMap<object, SampledTrack<number>>();
  return ({ weight }, t) => {
    if (!Array.isArray(weight)) return 1;
    let keyed = tracks.get(weight);
    if (!keyed) {
      keyed = { kind: 'sampled', keys: weight };
      tracks.set(weight, keyed);
    }
    return sampleTrack(keyed, t, cacheFor(keyed) as Map<number, (u: number) => number>) ?? 1;
  };
}

/** `gone` says the timeline was canceled, by a track's `onTick` among others: the tracks after it are not sampled. */
export function createTrackSampler(open?: OpenTrackHold, gone: () => boolean = () => false): TrackSampler {
  // Per-sampled-track sampling caches, dropped wholesale by `edited`.
  let caches = new WeakMap<object, Map<number, (u: number) => unknown>>();
  const cacheFor = (track: object): Map<number, (u: number) => unknown> => {
    let c = caches.get(track);
    if (!c) { c = new Map(); caches.set(track, c); }
    return c;
  };
  // By track, then by the nested placements it is reached through: one track nested in two places is two runs.
  const held = new Map<SampledTrack<unknown>, Map<string, Held>>();
  const nestedPath = createNestedPaths();
  let edit = 0;
  let pass = 0;
  // Each `apply`'s number: one an `onTick` started from inside another (a seek) supersedes it.
  let applying = 0;
  const shownTrackOf = createShownTracks();
  const weightAt = createWeights(cacheFor);

  const openOn = (st: SampledTrack<unknown>, h: Held): TrackHold => openHold(open, st, h);

  const place = (st: SampledTrack<unknown>, path: string, value: unknown, t: number, restores: boolean): void => {
    const runs = held.get(st) ?? new Map<string, Held>();
    held.set(st, runs);
    let h = runs.get(path);
    if (!h) {
      h = { hold: null, value, weight: 1, where: null, t, edit, pass };
      runs.set(path, h);
    }
    if (h.hold && h.edit !== edit && stale(st, h.opened!)) {
      // A target the track no longer names keeps what it shows, as one whose track was removed does.
      h.hold.leave(h.opened!.target !== st.target);
      h.hold = null;
    }
    const edited = h.edit !== edit;
    const moved = h.t !== t || edited;
    h.value = value;
    h.weight = weightAt(st, t);
    h.t = t;
    h.edit = edit;
    h.pass = pass;
    const { keys } = st;
    const where = t < keys[0].t ? 'before' : t > keys[keys.length - 1].t ? 'after' : 'inside';
    if (where === 'inside') {
      if (!h.hold) h.hold = openOn(st, h);
      else if (moved) h.hold.touch();
    } else if (where === 'before') {
      h.hold?.leave(false);
      h.hold = null;
    } else if (h.where !== 'after' || edited) {
      // Past its last key the move is made: the target keeps it unless what holds the track restores it, and is free for others to move.
      if (!restores) (h.hold ?? openOn(st, h)).leave(true);
      else h.hold?.leave(false);
      h.hold = null;
    }
    h.where = where;
  };

  const visit = (tracks: Track[], t: number, path: string, mine: number, restores: boolean): void => {
    for (let k = 0; k < tracks.length; k += 1) {
      const track = tracks[k];
      if (gone() || applying !== mine) return;
      if (track.kind === 'sampled') {
        const st = track as SampledTrack<unknown>;
        const v = sampleTrack(st, t, cacheFor(st));
        if (v === undefined) continue;
        if (st.target) place(st, path, v, t, restores);
        st.onTick?.(v);
      } else if (track.kind === 'timeline') {
        const inside = !track.window || (t >= track.window[0] && t < track.window[1]);
        const nested = nestedPath(tracks, k, path);
        if (track.shown) place(shownTrackOf(track), nested, inside ? 1 : 0, t, false);
        // Left unvisited, its tracks' holds are let go below, as an edit's removed tracks are.
        const lets = restores || track.restores === true;
        if (inside) visit(track.timeline.tracks, nestedTime(track, t - track.at), nested, mine, lets);
        else hide(track.timeline.tracks, t, nested, lets || t < track.window![0]);
      }
    }
  };

  /** Holds every `shown` under a nested timeline that does not exist at `t` at 0, as its own window closing would, and
   *  lets go of its sampled tracks' holds here, in track order, so a later track placing on the same target this pass
   *  is not overwritten by their release. They keep what they moved unless `restored`: where `t` is
   *  before the window's start they let go as a track before its first key does, and past its end where it restores them. */
  const hide = (tracks: Track[], t: number, path: string, restored: boolean): void => {
    for (let k = 0; k < tracks.length; k += 1) {
      const track = tracks[k];
      if (track.kind === 'sampled') {
        const runs = held.get(track as SampledTrack<unknown>);
        const h = runs?.get(path);
        if (runs && h) {
          h.hold?.leave(!restored);
          runs.delete(path);
          if (runs.size === 0) held.delete(track as SampledTrack<unknown>);
        }
        continue;
      }
      if (track.kind !== 'timeline') continue;
      const nested = nestedPath(tracks, k, path);
      if (track.shown) place(shownTrackOf(track), nested, 0, t, false);
      hide(track.timeline.tracks, t, nested, restored);
    }
  };

  return {
    apply(tracks, t) {
      pass += 1;
      applying += 1;
      const mine = applying;
      visit(tracks, t, '', mine, false);
      if (applying !== mine) return;
      // A track an edit took out of the timeline, or emptied, was not sampled this pass.
      for (const [st, runs] of held) {
        for (const [path, h] of runs) {
          if (h.pass === pass) continue;
          h.hold?.leave(true);
          runs.delete(path);
        }
        if (runs.size === 0) held.delete(st);
      }
    },
    edited() {
      caches = new WeakMap();
      edit += 1;
    },
    release(commit = true) {
      // Every hold lets go though a target's setter throws as one commits; the first throw goes on after.
      each([...held.values()].flatMap((runs) => [...runs.values()]), (h) => {
        const { hold } = h;
        if (!hold) return;
        h.hold = null;
        h.where = null;
        hold.leave(commit);
      });
    },
  };
}
