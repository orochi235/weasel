import type { Point } from '../paths/cubicMath';
import { clamp } from '../scalar';
import {
  copyStation,
  frozenBreaks,
  type TrackAtOptions,
  type TrackNearest,
  type TrackNearestOptions,
  type TrackLift,
  type TrackLiftSide,
  type TrackShape,
  type TrackStation,
} from './shape';
import { RAD_TO_DEG } from '../angle';
import { nearestInStretch } from './slice';
import { bendOf, withBend } from './bend';
import { mapContinuation } from './continuation';

/** A station as a run places an item: `normal` is the item's up after any flip, `tangent` its reading direction,
 *  `angle` the CSS rotation in degrees that tips an upright item to the place (0 = upright, clockwise positive, in
 *  (-180, 180]). Read right to left, `tangent` points against the direction `angle` turns an item's own left to right. */
export interface TrackPlace extends TrackStation {
  angle: number;
  /** True when `normal` points down the screen, so an item tipped by `angle` reads upside down. A run is turned over
   *  by one place alone, so one across 3 or 9 o'clock has turned places toward one end; an item that should read
   *  upright turns a half turn about its own center there. Nothing else in the place reflects it. */
  turned: boolean;
}

/** Whether an up `normal` points down the screen, y growing downward. */
const pointsDown = (normal: Point): boolean => normal.y > 1e-9;

/** The stretch `from..to` of a shape in reading order. It is itself a TrackShape: `at(g)` and `nearest(p).f` are
 *  in reading order, g = 0 at the reading start. */
export interface TrackRun extends TrackShape {
  readonly shape: TrackShape;
  /** The supplied start fraction clamped to the shape. */
  readonly from: number;
  /** The supplied end fraction clamped to the shape. */
  readonly to: number;
  /** True when items stand on the shape's normal turned over: under `side: 'auto'`, when that normal points down the screen
   *  at `about`, so they stand upright. */
  readonly flipped: boolean;
  /** True when reading order runs from `to` to `from`: against the shape's own direction where `from` is below `to`. */
  readonly reversed: boolean;
  /** True when reading runs against the shape's direction. */
  readonly against: boolean;
  /** The inline direction it reads in, from {@link TrackRunOptions.direction}. */
  readonly direction: 'ltr' | 'rtl';
  at(g: number, options?: TrackAtOptions): TrackPlace;
  /** The shape fraction reading fraction `g` falls at, unclamped: `from` at g = 0 and `to` at g = 1, or the other way
   *  round when the run is `reversed`. */
  toShape(g: number): number;
}

/** Which side of a shape a run's items stand on: `'auto'` whichever is upright, `'path'` the shape's own normal, `'flipped'`
 *  the other. */
export type TrackSide = 'auto' | 'path' | 'flipped';

/** How {@link trackRun} reads a shape: which side of it is up, and where that is judged. */
export interface TrackRunOptions {
  /** Default `'auto'`. */
  side?: TrackSide;
  /** The shape fraction `'auto'` judges the side at. Default the run's middle, `(from + to) / 2`. */
  about?: number;
  /** The inline direction items read in on the side the run stands on: `'rtl'` starts the run at its right end. Each
   *  item still stands as it would read left to right. Default `'ltr'`. */
  direction?: 'ltr' | 'rtl';
}

/** The stretch `from..to` (default the whole shape) as items read it: on the side `options.side` picks, reversed to read
 *  left to right on that side, or right to left under `options.direction: 'rtl'`. */
export function trackRun(shape: TrackShape, from = 0, to = 1, options: TrackRunOptions = {}): TrackRun {
  from = clamp(from, 0, 1);
  to = clamp(to, 0, 1);
  const { side = 'auto', about = (from + to) / 2, direction = 'ltr' } = options;
  const rtl = direction === 'rtl';
  const mid = shape.at(about);
  const flipped = side === 'auto' ? pointsDown(mid.normal) : side === 'flipped';
  const sgn = flipped ? -1 : 1;
  const reading = (n: Point): Point => ({ x: -(sgn * n.y), y: sgn * n.x });
  const r0 = reading(mid.normal);
  const span = to - from;
  const against = (r0.x * mid.tangent.x + r0.y * mid.tangent.y < 0) !== rtl;
  // Reading against the shape's direction over a stretch given high to low is reading `from` to `to`.
  const reversed = against !== span < 0;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const affine = (g: number): number => reversed ? to - g * span : from + g * span;

  const toG = (f: number): number => span === 0 ? 0 : reversed ? (to - f) / span : (f - from) / span;
  const place = (s: TrackStation): TrackPlace => {
    const dir = reading(s.normal);
    const angle = Math.atan2(dir.y, dir.x) * RAD_TO_DEG;
    const normal = { x: sgn * s.normal.x, y: sgn * s.normal.y };
    return {
      point: s.point,
      tangent: rtl ? { x: -dir.x, y: -dir.y } : dir,
      normal,
      angle: angle === 0 ? 0 : angle === -180 ? 180 : angle,
      turned: pointsDown(normal),
    };
  };

  const swap = (side: TrackLiftSide): TrackLiftSide => against ? (side === 'before' ? 'after' : 'before') : side;
  const closed = shape.closed && Math.abs(span) === 1;
  // Read in reading order, each break's arriving station is the shape's leaving one when the run reads against it.
  const inReading = (list: readonly TrackLift[] | undefined, keepSeam: boolean) => list && frozenBreaks(list
    .filter(({ f }) => (lo < f && f < hi) || (keepSeam && f === 1))
    .map((entry) => ({
      f: entry.f === 1 && keepSeam ? 1 : toG(entry.f),
      before: place(against ? entry.after : entry.before),
      after: place(against ? entry.before : entry.after),
    })).sort((a, b) => a.f - b.f));
  const lifts = inReading(shape.lifts, false);
  // A whole closed run keeps the shape's seam corner, where its reading meets itself, at its own seam.
  const corners = inReading(shape.corners, closed);
  // Each run lift's reading fraction to the shape's own, so toShape names the lift exactly rather than a rounding off it.
  const liftFractions = new Map(shape.lifts?.filter(({ f }) => lo < f && f < hi).map(({ f }) => [toG(f), f]));
  // The ends are the supplied fractions exactly: next to a pen lift, a rounding off one is the other stroke.
  const toShape = (g: number): number =>
    g === 0 ? (reversed ? to : from) : g === 1 ? (reversed ? from : to) : liftFractions.get(g) ?? affine(g);

  const at = (g: number, options?: TrackAtOptions): TrackPlace => {
    const fraction = options?.open ? g : clamp(g, 0, 1);
    const lift = lifts?.find(({ f }) => f === fraction);
    if (lift) return copyStation(options?.side === 'after' ? lift.after : lift.before);
    const f = toShape(fraction);
    // An open read naming its side is honored at the ends too, so it reads back what an open `nearest` answered there.
    const named = options?.open === true && options.side !== undefined;
    const side = named ? swap(options.side!) : f === lo && span !== 0 ? 'after' : f === hi ? 'before' : swap(options?.side ?? 'before');
    return place(shape.at(f, { ...options, side }));
  };

  const nearest = (p: Point, options?: TrackNearestOptions): TrackNearest => {
    const bounded = nearestInStretch(shape, lo, hi, p);
    const foot = options?.open ? shape.nearest(p, { open: true, about: toShape(options.about ?? 0.5) }) : bounded;
    const f = toG(foot.f);
    const result = { f, distance: bounded.distance };
    return foot.side ? { ...result, side: swap(foot.side) } : result;
  };

  const bend = bendOf(shape);
  // Read against the flipped normal, a bend toward the shape's normal is away from the run's.
  const continuation = mapContinuation(shape, { fraction: toG, scale: 1 / Math.abs(span), station: place, swap: against });
  return withBend<TrackRun>({
    kind: shape.kind,
    length: shape.length * Math.abs(span),
    closed,
    continuation,
    ...(lifts?.length ? { lifts } : {}),
    ...(corners?.length ? { corners } : {}),
    shape,
    from,
    to,
    flipped,
    reversed,
    against,
    direction,
    at,
    toShape,
    nearest,
  }, bend && ((g) => sgn * bend(toShape(g))));
}
