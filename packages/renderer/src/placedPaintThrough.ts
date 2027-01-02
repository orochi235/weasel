/** A paint placed in coordinates, taken through a matrix with the geometry it fills. */
import { isPatternPaint, type Paint } from '@weasel-js/paint';
import { isNonUniform, transformPoint, uniformScaleOf, type Affine } from '@weasel-js/geom';
import { shapeThrough } from './gradientShape';
import type { MeshGradientPaint } from './meshPaint/meshPaint';

type Point = { x: number; y: number };

const through = (m: Affine, p: Point): Point => {
  const [x, y] = transformPoint(m, p.x, p.y);
  return { x, y };
};

/**
 * `fill`, a gradient or pattern whose geometry is in coordinates (`units: 'world'` or `'local'`), with that geometry
 * mapped through `m`; any other paint as it is, one in `'bounds'` or `'screen'` units, or in none (which is
 * `'screen'`), included: `m` maps neither a box's fractions nor the viewport. `scale` is what a radius takes, `m`'s uniform scale unless
 * the caller has one more exact; what else `m` does to a radial or conic gradient goes into its `transform`.
 */
export function placedPaintThrough(
  fill: Paint, m: Affine, { scale = uniformScaleOf(m) }: { scale?: number } = {},
): Paint {
  if (!('units' in fill) || (fill.units !== 'world' && fill.units !== 'local')) return fill;
  const at = (p: Point): Point => through(m, p);
  // A kind core registers rather than one of `Paint`'s own.
  if ((fill.kind as string | undefined) === 'mesh-gradient') return meshThrough(fill, at);
  if (isPatternPaint(fill)) {
    const [a, b, c, d] = fill.transform ?? [1, 0, 0, 1];
    const transform = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d] as const;
    const { transform: _t, origin: _o, ...rest } = fill;
    const origin = at(fill.origin ?? { x: 0, y: 0 });
    const identity = transform[0] === 1 && transform[1] === 0 && transform[2] === 0 && transform[3] === 1;
    return { ...rest, ...(origin.x === 0 && origin.y === 0 ? {} : { origin }), ...(identity ? {} : { transform }) };
  }
  if (fill.kind === 'linear-gradient') {
    const from = at(fill.from);
    return { ...fill, from, to: linearEnd(from, fill.from, fill.to, m) };
  }
  // What `m` does beyond its uniform scale, which a radius takes. A map that flattens the plane has no such scale.
  const size = scale > 0 ? scale : 1;
  const linear = [m[0] / size, m[1] / size, m[2] / size, m[3] / size] as const;
  const similar = !isNonUniform(m);
  if (fill.kind === 'radial-gradient') {
    const placed = { ...fill, center: at(fill.center), radius: fill.radius * size };
    return similar && fill.transform === undefined ? placed : shapeThrough(placed, linear);
  }
  if (fill.kind === 'conic-gradient') {
    const placed = { ...fill, center: at(fill.center) };
    const turns = similar && m[0] * m[3] - m[1] * m[2] > 0 && fill.transform === undefined;
    return turns ? { ...placed, angle: fill.angle + Math.atan2(m[1], m[0]) } : shapeThrough(placed, linear);
  }
  return fill;
}

/** `fill`, a mesh gradient, with every point of its patches moved by `at`: exact for any affine map. One read from a
 *  document may lack its patches, as the renderer allows. */
function meshThrough(fill: Paint, at: (p: Point) => Point): Paint {
  const mesh = fill as unknown as Partial<MeshGradientPaint>;
  return { ...mesh, patches: (mesh.patches ?? []).map((patch) => ({ ...patch, points: patch.points.map(at) })) } as unknown as Paint;
}

/** Where a linear gradient from `from` to `to` ends once `m` maps it: its
 *  isolines stay lines, but under a skew or a non-uniform scale they no longer
 *  stand square to the mapped `from`–`to`, so the end is found from them. */
function linearEnd(start: Point, from: Point, to: Point, m: Affine): Point {
  const [a, b, c, d] = m;
  const det = a * d - b * c;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  if (det === 0 || len2 === 0) return through(m, to);
  // The gradient's direction through the inverse transpose of `m`'s linear part.
  const nx = d * dx - b * dy;
  const ny = a * dy - c * dx;
  // Already square to its isolines: the mapped end is the end, with no rounding.
  if ((a * dx + c * dy) * ny === (b * dx + d * dy) * nx) return through(m, to);
  const wx = nx / det / len2;
  const wy = ny / det / len2;
  const w2 = wx * wx + wy * wy;
  return { x: start.x + wx / w2, y: start.y + wy / w2 };
}
