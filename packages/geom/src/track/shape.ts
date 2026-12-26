import { nearestOnSegment } from '../nearest';
import type { Point } from '../paths/cubicMath';
import type { PathStation } from '../paths/pathMeasure';
import { clamp } from '../scalar';

/** A station on a track, plus the side items stand on. */
export interface TrackStation extends PathStation {
  /** Unit vector the items stand on: away from an arc's center, left of travel on a line. */
  normal: Point;
}

/** Which station of a pen lift: `'before'` is where the pen leaves the track, `'after'` where it comes down again. */
export type TrackLiftSide = 'before' | 'after';

/** A pen lift: a gap in the track that takes up none of its length, so one fraction `f` has a station on each side. */
export interface TrackLift {
  readonly f: number;
  readonly before: TrackStation;
  readonly after: TrackStation;
}

/** A corner: a point where the track's heading jumps, which takes up none of its length. `before` arrives at it and
 *  `after` leaves it; their points are the same, their tangents are not. */
export interface TrackCorner {
  readonly f: number;
  readonly before: TrackStation;
  readonly after: TrackStation;
}

/**
 * How a track goes on past its ends, as its open `at` carries it, in its own fractions: `'straight'` along each end,
 * `'hold'` at each end (a shape that cannot extend clamps), `'periodic'` round itself every `period`, or through a wider
 * `'stretch'` from `from` (at most 0) to `to` (at least 1) and then on past each of those straight or held. The breaks it meets
 * on the way are listed with it: a periodic one's in (0, period], its seam at `period`; a stretch's in (from, to).
 */
export type TrackContinuation =
  | { readonly kind: 'straight' }
  | { readonly kind: 'hold' }
  | {
    readonly kind: 'periodic';
    readonly period: number;
    readonly lifts?: readonly TrackLift[];
    readonly corners?: readonly TrackCorner[];
  }
  | {
    readonly kind: 'stretch';
    readonly from: number;
    readonly to: number;
    readonly lifts?: readonly TrackLift[];
    readonly corners?: readonly TrackCorner[];
    /** How it goes on past `from`, and past `to`. */
    readonly beyondStart: 'straight' | 'hold';
    readonly beyondEnd: 'straight' | 'hold';
  };

/** The nearest spot on a track to a point: its fraction along and the distance to it. */
export interface TrackNearest {
  f: number;
  distance: number;
  /** The side of a pen lift selected by the projection. */
  side?: TrackLiftSide;
}

/** How `nearest` treats a track's ends. */
export interface TrackNearestOptions {
  /** Let `f` run on past 0 and 1: a line and an open path extend straight, as `at` carries them on, an arc, an ellipse or a closed path round itself, unwrapped about
   *  `about`. A shape that cannot extend clamps. `distance` is to the track either way. */
  open?: boolean;
  /** Where along the track an open arc is unwrapped about, in the same terms as the `f` this `nearest` answers (a
   *  `TrackRun` reads it in reading order): a point is placed on whichever side of it is nearer by angle. Default 0.5,
   *  the middle. */
  about?: number;
}

/** How `at` treats a fraction past 0 or 1. */
export interface TrackAtOptions {
  /** Which station to read at a pen lift. Default 'before'. At the ends of a run or a slice a bounded read, or an open
   *  one naming no side, takes the interior station; an open read naming one takes that side, so it reads back the
   *  station an open `nearest` answered there. */
  side?: TrackLiftSide;
  /** Carry on past the ends rather than clamp: a line and an open path straight along their end, an arc and an ellipse
   *  round themselves, a closed path round its contour. Default false. */
  open?: boolean;
}

/** Which family a track shape belongs to. `'path'` is a shape over a measured `Path` (`pathShape`). */
export type TrackShapeKind = 'line' | 'arc' | 'ellipse' | 'path';

/** A curve a control lies along, addressed by fraction 0..1 of its length. */
export interface TrackShape {
  readonly kind: TrackShapeKind;
  readonly length: number;
  /** True when the track's end meets its start: a whole circle or ellipse, or a path that is one closed contour. */
  readonly closed: boolean;
  /** Pen lifts in ascending fraction order. */
  readonly lifts?: readonly TrackLift[];
  /** Corners in ascending fraction order: each authored vertex where the heading jumps, a closed track's seam among
   *  them at f = 1 when its heading jumps there. A sampler takes each as a station of its own, so it never cuts one. */
  readonly corners?: readonly TrackCorner[];
  /** How its open `at` goes on past its ends. Absent, a closed track is periodic every 1 with its own lifts and
   *  corners, and any other goes on straight. */
  readonly continuation?: TrackContinuation;
  /** The station at fraction `f`, clamped to 0..1 unless `options.open`. */
  at(f: number, options?: TrackAtOptions): TrackStation;
  /** The spot on the track nearest `p`. */
  nearest(p: Point, options?: TrackNearestOptions): TrackNearest;
}

/** A straight track from `from` to `to`; its normal is the left of travel. */
export function lineShape(start: Point, end: Point): TrackShape {
  const from = { ...start };
  const to = { ...end };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const tangent = length === 0 ? { x: 1, y: 0 } : { x: dx / length, y: dy / length };
  const normal = { x: tangent.y, y: -tangent.x };
  return {
    kind: 'line',
    length,
    closed: false,
    at(f, options) {
      const t = options?.open ? f : clamp(f, 0, 1);
      return {
        point: { x: from.x + t * dx, y: from.y + t * dy },
        tangent: { ...tangent },
        normal: { ...normal },
      };
    },
    nearest(p, options) {
      const n = nearestOnSegment(p.x, p.y, from.x, from.y, to.x, to.y);
      if (!options?.open || length === 0) return { f: n.t, distance: n.distance };
      const f = ((p.x - from.x) * dx + (p.y - from.y) * dy) / (length * length);
      return { f, distance: n.distance };
    },
  };
}

/** A fresh copy of a station, whatever else it carries, so a caller may edit what it is handed. */
export function copyStation<T extends TrackStation>(s: T): T {
  return { ...s, point: { ...s.point }, tangent: { ...s.tangent }, normal: { ...s.normal } };
}

const freezeStation = (s: TrackStation): TrackStation => {
  Object.freeze(s.point);
  Object.freeze(s.tangent);
  Object.freeze(s.normal);
  return Object.freeze(s);
};

/** `list`, its entries and their stations frozen through: lifts and corners a built track exposes. */
export function frozenBreaks<T extends { f: number; before: TrackStation; after: TrackStation }>(list: T[]): readonly T[] {
  for (const entry of list) {
    freezeStation(entry.before);
    freezeStation(entry.after);
    Object.freeze(entry);
  }
  return Object.freeze(list);
}

