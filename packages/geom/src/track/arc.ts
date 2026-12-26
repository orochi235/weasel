import type { Point } from '../paths/cubicMath';
import { DEG_TO_RAD, wrapPositive } from '../angle';
import { clamp } from '../scalar';
import type { TrackAtOptions, TrackContinuation, TrackShape, TrackStation } from './shape';
import { withBend } from './bend';

/** An arc track: degrees clockwise from 12 o'clock on a y-down plane. Equal `start` and `end` is a whole circle. */
export interface ArcTrackSpec {
  center: Point;
  radius: number;
  start: number;
  end: number;
  /** Which way the track runs from `start` to `end`. Default `'cw'`. */
  direction?: 'cw' | 'ccw';
}

/** A track shape that remembers the arc it was built from, so path data can be drawn as arcs. The spec is a frozen
 *  copy: what is drawn and what is sampled are one arc. */
export type ArcTrackShape = TrackShape & { readonly arc: Readonly<ArcTrackSpec> & { readonly center: Readonly<Point> } };

/** An arc track; its normal points away from the center, whichever way it runs. */
export function arcShape(input: ArcTrackSpec): ArcTrackShape {
  const spec = Object.freeze({ ...input, center: Object.freeze({ ...input.center }) });
  const { center, radius, start } = spec;
  const sign = spec.direction === 'ccw' ? -1 : 1;
  const raw = wrapPositive(sign * (spec.end - start), 360);
  const sweep = raw === 0 ? 360 : raw;
  const length = radius * sweep * DEG_TO_RAD;

  const at = (f: number, options?: TrackAtOptions): TrackStation => {
    const t = options?.open ? f : clamp(f, 0, 1);
    const theta = (start + sign * t * sweep) * DEG_TO_RAD;
    const s = Math.sin(theta);
    const c = Math.cos(theta);
    return {
      point: { x: center.x + radius * s, y: center.y - radius * c },
      tangent: { x: sign * c, y: sign * s },
      normal: { x: s, y: -c },
    };
  };

  // Open, it carries on round its circle: a lap is 360 degrees of its sweep.
  const continuation: TrackContinuation | undefined = raw === 0 ? undefined : { kind: 'periodic', period: 360 / sweep };
  const shape: TrackShape = {
    kind: 'arc',
    length,
    closed: raw === 0,
    ...(continuation ? { continuation } : {}),
    at,
    nearest(p, options) {
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      // A zero-length arc is one station, so every point projects to f = 0, as a line's, path's or ellipse's does.
      if (length === 0) return { f: 0, distance: Math.hypot(dx, dy) };
      const angle = dx === 0 && dy === 0 ? 0 : Math.atan2(dx, -dy) / DEG_TO_RAD;
      const offset = wrapPositive(sign * (angle - start), 360);
      let f: number;
      if (offset <= sweep) f = offset / sweep;
      else f = 360 - offset < offset - sweep ? 0 : 1;
      const q = at(f).point;
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      if (!options?.open) return { f, distance: dist };
      const mid = (options.about ?? 0.5) * sweep;
      const unwrapped = mid + wrapPositive(offset - mid + 180, 360) - 180;
      return { f: unwrapped / sweep, distance: dist };
    },
  };
  Object.defineProperty(shape, 'arc', { value: spec, enumerable: false });
  // It bends away from its normal, by one over its radius everywhere.
  return withBend(shape as ArcTrackShape, radius > 0 ? () => -1 / radius : undefined);
}
