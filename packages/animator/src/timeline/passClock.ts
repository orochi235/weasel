import { type Remap, remapStretches, sourceAt } from '@msb235/blits';
import { lerp } from '@weasel-js/geom';

/** A stretch of one pass of a nested timeline over which its own clock runs forward. */
export interface ForwardStretch {
  /** Where it starts and ends, ms into the pass: equal where a curve on its way back jumps ahead. */
  readonly at: readonly [from: number, to: number];
  /** Where its own clock starts and ends it. */
  readonly source: readonly [from: number, to: number];
  /** Its own clock `e` ms into the pass, for an `e` inside the stretch. */
  sourceIn(e: number): number;
  /** How many ms into the pass its own clock first reaches `t`, for a `t` inside `source`. */
  placeOf(t: number): number;
}

interface Laid {
  own: number;
  from: number | undefined;
  to: number | undefined;
  length: number | undefined;
  curve: Remap['curve'];
  stretches: readonly ForwardStretch[];
}

const clampTo = ([lo, hi]: readonly [number, number], v: number): number => Math.min(Math.max(v, lo), hi);

const straight = (at: readonly [number, number], source: readonly [number, number]): ForwardStretch => {
  const [a0, a1] = at;
  const [s0, s1] = source;
  // Ends given back exactly, so a stretch and the one after it meet on the same time.
  const along = (v: number, from: readonly [number, number], to: readonly [number, number]): number => {
    if (v <= from[0]) return to[0];
    if (v >= from[1]) return to[1];
    return lerp(to[0], to[1], (v - from[0]) / (from[1] - from[0]));
  };
  const same = a0 === s0 && a1 === s1;
  return {
    at,
    source,
    sourceIn: (e) => (same ? clampTo(source, e) : along(e, at, source)),
    placeOf: (t) => (same ? clampTo(at, t) : along(t, source, at)),
  };
};

/** A stretch of `remap`'s curve, placed by halving: the curve runs one way over it, so each time has one first place. */
function curved(remap: Remap, own: number, at: readonly [number, number], source: readonly [number, number]): ForwardStretch {
  const sourceIn = (e: number): number => {
    if (e <= at[0]) return source[0];
    if (e >= at[1]) return source[1];
    return clampTo(source, sourceAt(remap, e, own, false));
  };
  const least = (at[1] - at[0]) * 2 ** -40;
  const places = new Map<number, number>();
  return {
    at,
    source,
    sourceIn,
    placeOf(t) {
      if (t <= source[0]) return at[0];
      const known = places.get(t);
      if (known !== undefined) return known;
      let lo = at[0];
      let hi = at[1];
      while (hi - lo > least) {
        const mid = lo + (hi - lo) / 2;
        if (mid <= lo || mid >= hi) break;
        if (sourceIn(mid) < t) lo = mid;
        else hi = mid;
      }
      places.set(t, hi);
      return hi;
    },
  };
}

function layOut(remap: Remap, own: number): readonly ForwardStretch[] {
  const even = remap.curve === undefined || remap.curve === 'linear';
  return remapStretches(remap, own)
    .filter(({ source }) => source[1] > source[0])
    .map(({ at, source }) => (even ? straight(at, source) : curved(remap, own, at, source)));
}

/** What each remap was last laid out as: event firing and booking read it every frame, and a function's curve is read
 *  at hundreds of points to find where it turns. */
const laid = new WeakMap<Remap, Laid>();

/** The stretches of one pass over which a nested timeline's own clock runs forward, in order, for one whose clock
 *  without a remap runs `own` ms. A clock run back, or held for the whole pass, has none. */
export function forwardStretches(remap: Remap | undefined, own: number): readonly ForwardStretch[] {
  if (!remap) return own > 0 ? [straight([0, own], [0, own])] : [];
  const { window, length, curve } = remap;
  const from = window?.[0];
  const to = window?.[1];
  const known = laid.get(remap);
  // Compared field by field, as an edit may write to the remap in place.
  if (known && known.own === own && known.from === from && known.to === to && known.length === length && known.curve === curve)
    return known.stretches;
  // From a copy, so a stretch laid out before an edit still reads the curve it was laid out on.
  const copy: Remap = { ...remap, ...(window ? { window: [window[0], window[1]] as const } : {}) };
  const stretches = layOut(copy, own);
  laid.set(remap, { own, from, to, length, curve, stretches });
  return stretches;
}
