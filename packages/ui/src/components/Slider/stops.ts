import { clamp } from '@weasel-js/geom';
import { decimal } from '@weasel-js/quantity';
import type { BoundsCtx, Thumb } from './types';

/** How close a drag has to come to a stop, in track pixels, to land on it. */
export const STOP_SNAP_PX = 8;

/** The two-way map between a thumb's value as the consumer gave it and its value on the track: an endless end's ±Infinity
 *  and the end stop that stands for it. */
export interface BoundsView {
  /** A track value as the consumer sees it. */
  out: (v: number) => number;
  /** A value the consumer gave, onto the track. */
  in: (v: number) => number;
}

/** Where `thumb` may go: its own `bounds` held to the span `min` to `max`, or the span where it has none. Each end is
 *  held to the span, so bounds wholly past an end collapse onto it, and an inverted pair collapses onto its low end:
 *  never a value off the track, and never a low limit above the high one. With a `view`, a `bounds` function is handed
 *  the list as the consumer gave it (an endless end's thumb at ±Infinity), and what it returns is mapped back. Where
 *  the span runs past the finite `range` to an endless end's stop, the gap between is not a value: an end that falls in
 *  it moves out of it, an upper end down to the finite end and a lower end up to the stop (mirrored below the range),
 *  and a pair wholly inside it collapses onto the finite end, so a finite cap never reaches infinity. */
export function resolveBounds(thumb: Thumb, ctx: BoundsCtx, min: number, max: number, view?: BoundsView, range?: readonly [number, number]): [number, number] {
  if (!thumb.bounds) return [min, max];
  const seen = view ? { ...ctx, thumbs: ctx.thumbs.map(t => ({ ...t, value: view.out(t.value) })) } : ctx;
  const given = typeof thumb.bounds === 'function' ? thumb.bounds(seen) : thumb.bounds;
  const tuple = view ? given.map(view.in) : given;
  let lo = clamp(tuple[0]!, min, max);
  let hi = clamp(tuple[1]!, min, max);
  if (range) {
    const [first, last] = range;
    const above = (v: number) => v > last && v < max;
    const below = (v: number) => v < first && v > min;
    if (above(lo) && above(hi)) return [last, last];
    if (below(lo) && below(hi)) return [first, first];
    if (above(hi)) hi = last;
    if (above(lo)) lo = max;
    if (below(lo)) lo = first;
    if (below(hi)) hi = min;
  }
  return [lo, Math.max(lo, hi)];
}

/** Where the point `f` of the way across the value span from its left end falls in a box as wide as the track.
 *  The rail element is laid out from the same `--rp-thumb-inset`. */
export function fractionToPosition(f: number): string {
  return `calc(var(--rp-thumb-inset) + ${f} * (100% - 2 * var(--rp-thumb-inset)))`;
}

export const READOUT = decimal({ places: 3 });
