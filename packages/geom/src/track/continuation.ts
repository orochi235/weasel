import type { TrackContinuation, TrackCorner, TrackLift, TrackShape, TrackStation } from './shape';

/** A lift or a corner: one fraction, a station arriving and one leaving. */
type Break = TrackLift | TrackCorner;

/** How `shape` goes on past its ends, its default filled in: periodic every 1 when closed, else straight. */
export function continuationOf(shape: TrackShape): TrackContinuation {
  if (shape.continuation) return shape.continuation;
  if (!shape.closed) return { kind: 'straight' };
  return {
    kind: 'periodic',
    period: 1,
    ...(shape.lifts?.length ? { lifts: shape.lifts } : {}),
    ...(shape.corners?.length ? { corners: shape.corners } : {}),
  };
}

/** How a derived shape reads its base: its own fraction for each base fraction (affine), how many of its fractions a
 *  base fraction spans, and whether it reads the base backward, swapping each break's stations. */
export interface ContinuationMap {
  readonly fraction: (f: number) => number;
  readonly scale: number;
  readonly station: (s: TrackStation) => TrackStation;
  readonly swap: boolean;
}

/** `base`'s continuation in the fractions of a shape that reads it through `map`, as a slice or a run does. */
export function mapContinuation(base: TrackShape, map: ContinuationMap): TrackContinuation {
  if (!(map.scale > 0) || !Number.isFinite(map.scale)) return { kind: 'hold' };
  const c = continuationOf(base);
  const breaks = (list: readonly Break[] | undefined, wrap?: number) => list?.map((entry) => {
    let f = map.fraction(entry.f);
    if (wrap !== undefined) f -= wrap * (Math.ceil(f / wrap) - 1);
    return {
      f,
      before: map.station(map.swap ? entry.after : entry.before),
      after: map.station(map.swap ? entry.before : entry.after),
    };
  }).sort((a, b) => a.f - b.f);
  const listed = (lifts: readonly Break[] | undefined, corners: readonly Break[] | undefined, wrap?: number) => {
    const l = breaks(lifts, wrap);
    const k = breaks(corners, wrap);
    return { ...(l?.length ? { lifts: l } : {}), ...(k?.length ? { corners: k } : {}) };
  };
  if (c.kind === 'periodic') {
    const period = c.period * map.scale;
    return { kind: 'periodic', period, ...listed(c.lifts, c.corners, period) };
  }
  const [a, b, start, end, lifts, corners] = c.kind === 'stretch'
    ? [c.from, c.to, c.beyondStart, c.beyondEnd, c.lifts, c.corners] as const
    : [0, 1, c.kind, c.kind, base.lifts, base.corners] as const;
  const [from, to] = [map.fraction(a), map.fraction(b)];
  // Read backward, the base's end is this shape's start.
  return from <= to
    ? { kind: 'stretch', from, to, beyondStart: start, beyondEnd: end, ...listed(lifts, corners) }
    : { kind: 'stretch', from: to, to: from, beyondStart: end, beyondEnd: start, ...listed(lifts, corners) };
}
