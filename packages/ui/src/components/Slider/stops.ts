import { clamp } from '@weasel-js/geom';
import { decimal } from '@weasel-js/quantity';
import type { BoundsCtx, Thumb } from './types';

/** How close a drag has to come to a stop, in track pixels, to land on it. */
export const STOP_SNAP_PX = 8;

/** Where `thumb` may go: its own `bounds` held to the span `min` to `max`, or the span where it has none. Each end is
 *  held to the span, so bounds wholly past an end collapse onto it, and an inverted pair collapses onto its low end:
 *  never a value off the track, and never a low limit above the high one. */
export function resolveBounds(thumb: Thumb, ctx: BoundsCtx, min: number, max: number): [number, number] {
  if (!thumb.bounds) return [min, max];
  const tuple = typeof thumb.bounds === 'function' ? thumb.bounds(ctx) : thumb.bounds;
  const lo = clamp(tuple[0], min, max);
  return [lo, Math.max(lo, clamp(tuple[1], min, max))];
}

/** Where the point `f` of the way across the value span from its left end falls in a box as wide as the track.
 *  The rail element is laid out from the same `--rp-thumb-inset`. */
export function fractionToPosition(f: number): string {
  return `calc(var(--rp-thumb-inset) + ${f} * (100% - 2 * var(--rp-thumb-inset)))`;
}

export const READOUT = decimal({ places: 3 });
