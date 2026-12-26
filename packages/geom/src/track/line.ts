import { clamp01 } from '../scalar';
import { wrapPositive } from '../angle';
import { placeAlongRun, type RunAlign, type RunPlace } from './place';
import { trackRun, type TrackRun, type TrackSide } from './run';
import type { TrackShape } from './shape';

/** How {@link placeLineAlong} reads its shape and spaces its items. */
export interface PlaceLineAlongOptions {
  /** Which side of the shape the line stands on. Default `'auto'`: whichever reads upright where the line's middle sits. */
  side?: TrackSide;
  /** The inline direction the line reads in. Default `'ltr'`. */
  direction?: 'ltr' | 'rtl';
  /** Space between each two items. Default 0. */
  gap?: number;
  /** How far each item stands off the shape, along its up. Default 0. */
  shift?: number;
}

/** A line laid along a shape: the run it reads along, each item's place, and whether each is drawn. */
export interface LaidLine {
  run: TrackRun;
  places: RunPlace[];
  /** False for an item on a closed shape whose middle is a whole lap or more on from the first item's start, which
   *  would sit on another; true for every item of an open shape, whose items past an end carry on straight beyond it. */
  drawn: boolean[];
}

/**
 * A line of items (a label's graphemes, text on a path) laid end to end along `shape`, its middle `center` px from the
 * shape's start, measured in the shape's own direction and unwrapped. The side that reads upright is judged at that
 * middle, not at the shape's, so a short line reads upright wherever it sits; turned over, the line keeps that stretch
 * of the shape. A closed shape carries items on past its seam; an open one carries them straight on past its ends. A
 * line long enough to cross 3 or 9 o'clock still tips over toward one end, as text on a path does.
 */
export function placeLineAlong(
  shape: TrackShape,
  lengths: readonly number[],
  center: number,
  options: PlaceLineAlongOptions = {},
): LaidLine {
  const { side = 'auto', direction = 'ltr', gap = 0, shift = 0 } = options;
  const L = shape.length;
  const closed = shape.closed;
  const fraction = L > 0 ? center / L : 0;
  const about = closed ? wrapPositive(fraction, 1) : clamp01(fraction) || 0;
  const run = trackRun(shape, 0, 1, { side, about, direction });
  const at = run.reversed ? L - center : center;
  const places = placeAlongRun(run, lengths, { gap, align: 'center', at, shift, wrap: closed });
  const firstStart = places.length > 0 ? places[0]!.center - lengths[0]! / 2 : 0;
  const hair = 1e-9 * Math.max(1, L);
  const drawn = places.map((place) => !closed || place.center - firstStart < L - hair);
  return { run, places, drawn };
}

/**
 * Where the middle of a line `total` px long sits along `shape`, in px from its start in the shape's own direction, when
 * it is aligned by `align` to that end of the shape as it reads by default (upright at the shape's middle, in
 * `direction`) and laid back `offset` px from there: the `center` {@link placeLineAlong} takes.
 */
export function lineCenterAlong(
  shape: TrackShape,
  total: number,
  align: RunAlign,
  offset = 0,
  direction: 'ltr' | 'rtl' = 'ltr',
): number {
  const L = shape.length;
  const k = align === 'start' ? 0 : align === 'end' ? 1 : 0.5;
  const reading = k * L - offset + (0.5 - k) * total;
  return trackRun(shape, 0, 1, { direction }).reversed ? L - reading : reading;
}
