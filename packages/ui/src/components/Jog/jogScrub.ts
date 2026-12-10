import {
  arcShape, ellipseShape, lineShape, trackSlice, type ArcTrackShape, type EllipseTrackShape, type TrackRun, type TrackShape,
} from '@weasel-js/geom';

const flip = (direction: 'cw' | 'ccw' | undefined): 'cw' | 'ccw' => (direction === 'ccw' ? 'cw' : 'ccw');
const negate = (v: { x: number; y: number }) => ({ x: -v.x, y: -v.y });

/** `shape` run the other way, its start where its end was. An arc stays an arc and an ellipse an ellipse, so each still
 *  draws as one. */
export function reversedShape(shape: TrackShape): TrackShape {
  if (shape.kind === 'arc' && 'arc' in shape) {
    const { center, radius, start, end, direction } = (shape as ArcTrackShape).arc;
    return arcShape({ center, radius, start: end, end: start, direction: flip(direction) });
  }
  if (shape.kind === 'ellipse' && 'ellipse' in shape) {
    const { center, radiusX, radiusY, start, end, direction } = (shape as EllipseTrackShape).ellipse;
    return ellipseShape({ center, radiusX, radiusY, start: end, end: start, direction: flip(direction) });
  }
  if (shape.kind === 'line') return lineShape(shape.at(1).point, shape.at(0).point);
  return {
    kind: shape.kind,
    length: shape.length,
    closed: shape.closed,
    at(f, options) {
      const { point, tangent, normal } = shape.at(1 - f, options);
      return { point, tangent: negate(tangent), normal: negate(normal) };
    },
    nearest(p, options) {
      const about = options?.about === undefined ? undefined : 1 - options.about;
      const { f, distance } = shape.nearest(p, options && { ...options, ...(about === undefined ? {} : { about }) });
      return { f: 1 - f, distance };
    },
  };
}

/**
 * The scrubber's shape over the stretch `lo..hi` px along `run`, running in reading order. A stretch on the run, or with
 * at least `min` of it on the run, follows the run's part of it; one past an end, or with less than `min` on it, is a line
 * along the tangent of the end it lies past most, where the row's parts past that end are laid.
 */
export function scrubShapeFor(run: TrackRun, lo: number, hi: number, min: number): TrackShape {
  const { length } = run;
  if (length <= 0) {
    const f = run.toShape(0.5);
    return trackSlice(run.shape, f, f);
  }
  const onLo = Math.min(length, Math.max(0, lo));
  const onHi = Math.min(length, Math.max(0, hi));
  if (onHi - onLo >= Math.min(min, hi - lo)) {
    const a = run.toShape(onLo / length);
    const b = run.toShape(onHi / length);
    return a <= b ? trackSlice(run.shape, a, b) : reversedShape(trackSlice(run.shape, b, a));
  }
  const before = Math.max(0, Math.min(hi, 0) - lo);
  const after = Math.max(0, hi - Math.max(lo, length));
  const base = after > before ? length : 0;
  const { point, tangent } = run.at(base / length);
  const along = (d: number) => ({ x: point.x + (d - base) * tangent.x, y: point.y + (d - base) * tangent.y });
  return lineShape(along(lo), along(hi));
}
