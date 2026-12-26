import type { Path } from '../path';
import type { PathStation } from '../paths/pathMeasure';
import type { Point } from '../paths/cubicMath';
import { measurePath } from '../paths/pathMeasure';
import { clamp } from '../scalar';
import { copyStation, frozenBreaks, type TrackShape, type TrackStation } from './shape';
import { wrapPositive } from '../angle';
import { pathBendAt, withBend } from './bend';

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

  const station = ({point, tangent}: PathStation): TrackStation =>
    ({ point, tangent, normal: { x: tangent.y, y: -tangent.x } });
  // Copied out of the measure and frozen, so nothing a caller is handed can reach what the track reads.
  const breakOf = ({ s, before, after }: (typeof measure.breaks)[number]) =>
    ({ f: s / length, before: copyStation(station(before)), after: copyStation(station(after)) });
  const lifts = frozenBreaks(measure.breaks.filter((entry) => entry.lift).map(breakOf));
  const corners = frozenBreaks(length === 0 ? [] : measure.breaks.filter((entry) => !entry.lift).map(breakOf));

  const shape: TrackShape = {
    kind: 'path',
    length,
    closed,
    ...(lifts.length ? { lifts } : {}),
    ...(corners.length ? { corners } : {}),
    at(f, options) {
      const open = options?.open === true && (f < 0 || f > 1);
      const g = open && closed ? wrapPositive(f, 1) : clamp(f, 0, 1);
      const lift = lifts.find(({ f }) => f === g);
      if (lift) return copyStation(options?.side === 'after' ? lift.after : lift.before);
      const { point, tangent } = measure.at(g * length, true);
      // An open path past an end carries on straight along it.
      const past = open && !closed ? (f - g) * length : 0;
      return { point: { x: point.x + past * tangent.x, y: point.y + past * tangent.y }, tangent, normal: { x: tangent.y, y: -tangent.x } };
    },
    nearest(p: Point, opts) {
      const n = measure.nearest(p);
      const f = length === 0 ? 0 : n.s / length;
      const bounded = n.side ? { f, distance: n.distance, side: n.side } : { f, distance: n.distance };
      if (!opts?.open || length === 0) return bounded;
      if (closed) return { f: f + Math.round((opts.about ?? 0.5) - f), distance: n.distance };
      let best = f;
      let distance = n.distance;
      for (const end of [0, 1]) {
        const { point, tangent } = measure.at(end * length, true);
        const dx = p.x - point.x;
        const dy = p.y - point.y;
        const projection = dx * tangent.x + dy * tangent.y;
        const past = end === 0 ? Math.min(0, projection) : Math.max(0, projection);
        const candidate = Math.hypot(dx - past * tangent.x, dy - past * tangent.y);
        if (candidate < distance) {
          best = end + past / length;
          distance = candidate;
        }
      }
      return best === f ? bounded : { f: best, distance: n.distance };
    },
  };
  Object.defineProperty(shape, 'path', { value: path, enumerable: false });
  const bend = (f: number): number => pathBendAt(path, (closed && (f < 0 || f > 1) ? wrapPositive(f, 1) : f) * length);
  return withBend(shape as PathTrackShape, length > 0 ? bend : undefined);
}
