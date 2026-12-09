import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { measurePath } from '../paths/pathMeasure';
import { clamp } from '../scalar';
import type { TrackShape } from './shape';
import { wrapPositive } from '../angle';

/** A track shape that remembers the path it was built from, so path data can be drawn as the path itself. */
export type PathTrackShape = TrackShape & { readonly path: Path };

/**
 * A track along any path, every subpath counted in order, addressed by fraction of its length. Its normal is the left of
 * travel, as a line's is: outward on a contour drawn clockwise on screen. `null` for a path with no points.
 */
export function pathShape(path: Path, options: { flattenTolerance?: number } = {}): PathTrackShape | null {
  const measure = measurePath(path, { ...options, keepCorners: true });
  if (!measure) return null;
  const { length, closed } = measure;

  const shape: TrackShape = {
    kind: 'path',
    length,
    closed,
    at(f, options) {
      const open = options?.open === true && (f < 0 || f > 1);
      const g = open && closed ? wrapPositive(f, 1) : clamp(f, 0, 1);
      const { point, tangent } = measure.at(g * length, true);
      // An open path past an end carries on straight along it.
      const past = open && !closed ? (f - g) * length : 0;
      return { point: { x: point.x + past * tangent.x, y: point.y + past * tangent.y }, tangent, normal: { x: tangent.y, y: -tangent.x } };
    },
    nearest(p: Point, opts) {
      const n = measure.nearest(p);
      const f = length === 0 ? 0 : n.s / length;
      if (!opts?.open || length === 0) return { f, distance: n.distance };
      if (closed) return { f: f + Math.round((opts.about ?? 0.5) - f), distance: n.distance };
      // Past an end, along the straight line `at` carries the path on by.
      const end = f <= 0 ? 0 : f >= 1 ? 1 : -1;
      if (end < 0) return { f, distance: n.distance };
      const { point, tangent } = measure.at(end * length, true);
      const past = ((p.x - point.x) * tangent.x + (p.y - point.y) * tangent.y) / length;
      return { f: end === 0 ? Math.min(0, past) : 1 + Math.max(0, past), distance: n.distance };
    },
  };
  Object.defineProperty(shape, 'path', { value: path, enumerable: false });
  return shape as PathTrackShape;
}
