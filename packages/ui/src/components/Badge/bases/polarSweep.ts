import { DEG_TO_RAD } from '@weasel-js/geom';
import { repeatCount } from '../shapes/params';
import { MAX_SAMPLES } from './polygonSampler';

/**
 * The outline of a symmetric polar shape about the viewBox center (50, 50): `samples` vertices, between `min` and
 * {@link MAX_SAMPLES} and rounded up to a multiple of `sectors`, swept clockwise from the axis at `rotation` degrees.
 * `radiusAt` takes the angle from that axis, in radians. Every symmetry sector gets the same samples, so each axis
 * the outline mirrors or repeats about is a vertex.
 */
export function polarSweep(
  samples: number, min: number, sectors: number, rotation: number, radiusAt: (fromAxis: number) => number,
): [number, number][] {
  const n = Math.ceil(repeatCount(samples, min, MAX_SAMPLES) / sectors) * sectors;
  const rot = rotation * DEG_TO_RAD;
  const verts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const fromAxis = (i / n) * 2 * Math.PI;
    const θ = rot + fromAxis;
    const r = radiusAt(fromAxis);
    verts.push([50 + r * Math.cos(θ), 50 + r * Math.sin(θ)]);
  }
  return verts;
}
