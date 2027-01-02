import type { Affine } from '../affine';
import { transformCoords } from '../affine';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { Path, PolygonPath, RectPath } from '../path';
import { resolveCorners } from './corners';
import { hasCorners, scaleCorners } from './cornerSpec';
import { preserveClosingAnchors } from './preserveClosingAnchors';
import { coordsFrom, originFor } from './pathOrigin';

/** A rotation or shear term moving a rect's edge by less than this fraction of
 *  the rect's mapped extent along it is rounding left by composing transforms
 *  (a half turn's sine is 1.2e-16), not a slant. */
const AXIS_ALIGNED_EPSILON = 1e-9;

/** Apply an `Affine` to a path's geometry. Never mutates the input.
 *
 * Axis-aligned maps keep a `RectPath` a rect, normalizing negative extent
 * (mirror): those whose rotation and shear shift each edge of the rect by under
 * 1e-9 of its mapped extent along that edge. Rotation or
 * shear promotes the rect's four corners to a `PolygonPath`.
 *
 * A polygon that had no origin and lands past `ORIGIN_THRESHOLD` is measured
 * from the one `originFor` picks, so the map's doubles survive the float32
 * coords; `autoOrigin: false` keeps it origin-free. One with no origin that
 * draws before its first `M`, so starts at (0, 0), is measured from where
 * (0, 0) lands, whatever `autoOrigin` says. */
export function transformPath(path: Path, m: Affine, opts: TransformPathOptions = {}): Path {
  const [a, b, c, d, e, f] = m;
  if (path.kind === 'rect') {
    const x0 = a * path.x + c * path.y + e, y0 = b * path.x + d * path.y + f;
    const xShift = Math.abs(c * path.height), yShift = Math.abs(b * path.width);
    if (xShift <= AXIS_ALIGNED_EPSILON * Math.abs(a * path.width) && yShift <= AXIS_ALIGNED_EPSILON * Math.abs(d * path.height)) {
      // Pure scale + translate — corners remain axis-aligned. The extent scales
      // on its own, so a far-out rect keeps a size its edges' difference would round away.
      // A shear too small to slant an edge can still move a rect lying far from 0, so its corner maps by the whole map.
      const w = a * path.width;
      const h = d * path.height;
      return {
        kind: 'rect',
        x: w < 0 ? x0 + w : x0,
        y: h < 0 ? y0 + h : y0,
        width: Math.abs(w),
        height: Math.abs(h),
      };
    }
    return mapRectCorners(path, m, opts);
  }
  return transformPolygon(path, m, opts);
}

/** `rect`'s four corners under `m` as a closed polygon starting at its (x, y) corner: mapped in doubles, and
 *  measured from an origin only once they land. */
export function mapRectCorners(rect: RectPath, m: Affine, opts: Pick<TransformPathOptions, 'autoOrigin'> = {}): PolygonPath {
  const [a, b, c, d, e, f] = m;
  const x0 = a * rect.x + c * rect.y + e, y0 = b * rect.x + d * rect.y + f;
  const ux = a * rect.width, uy = b * rect.width;
  const vx = c * rect.height, vy = d * rect.height;
  const mapped = [x0, y0, x0 + ux, y0 + uy, x0 + ux + vx, y0 + uy + vy, x0 + vx, y0 + vy];
  const picked = opts.autoOrigin !== false ? originFor(mapped) : undefined;
  return {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z),
    coords: coordsFrom(picked, mapped),
    fillRule: 'nonzero',
    ...(picked ? { origin: picked } : {}),
  };
}

/** Whether a drawing command comes before the first `M` of `commands`. */
export function drawsBeforeMove(commands: ArrayLike<number>): boolean {
  for (let i = 0; i < commands.length; i++) {
    if (commands[i] === PATH_M) return false;
    if (commands[i] !== PATH_Z) return true;
  }
  return false;
}

/** Options for {@link transformPath}. */
export interface TransformPathOptions {
  /** Give a far-out result with no origin one. Default true. */
  autoOrigin?: boolean;
  /** Under a map that does not scale every direction alike, draw a polygon's corners as the curves the map makes of
   *  them, dropping their specs. Default false: each radius scales by the map's mean scale and stays editable, which
   *  redraws a corner from that one radius rather than stretching it. */
  expandCorners?: boolean;
}

/** Whether `m` scales every direction alike: a rotation, mirror, and uniform scale, which keep a corner's shape. */
function conformal(m: Affine): boolean {
  const [a, b, c, d] = m;
  const p = a * a + b * b, q = c * c + d * d;
  const tolerance = AXIS_ALIGNED_EPSILON * Math.max(p, q);
  return Math.abs(a * c + b * d) <= tolerance && Math.abs(p - q) <= tolerance;
}

function transformPolygon(path: PolygonPath, m: Affine, opts: TransformPathOptions): PolygonPath {
  // A corner radius scales as a length does, by the map's mean scale: exact only where the map scales every
  // direction alike.
  const source = opts.expandCorners && hasCorners(path) && !conformal(m) ? resolveCorners(path) : path;
  const scaled = scaleCorners(source, Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])));
  const kept = { x: m[0] !== 0 || m[2] !== 0, y: m[1] !== 0 || m[3] !== 0 };
  const o = source.origin;
  if (o === undefined) {
    const mapped = transformCoords(m, source.coords);
    // A path that draws before its first `M` starts at its origin, (0, 0) here: measure
    // the result from where that start lands, or the start would stay behind.
    const picked = drawsBeforeMove(source.commands)
      ? (m[4] !== 0 || m[5] !== 0 ? { x: m[4], y: m[5] } : undefined)
      : (opts.autoOrigin !== false ? originFor(mapped) : undefined);
    const coords = preserveClosingAnchors(source, coordsFrom(picked, mapped), picked, kept);
    return picked ? { ...scaled, coords, origin: picked } : { ...scaled, coords };
  }
  // The translation moves the origin, in doubles; the coords take only the
  // linear part, so they stay offsets from it.
  const [a, b, c, d, e, f] = m;
  const origin = { x: a * o.x + c * o.y + e, y: b * o.x + d * o.y + f };
  const coords = preserveClosingAnchors(source, Float32Array.from(transformCoords([a, b, c, d, 0, 0], source.coords)), origin, kept);
  return { ...scaled, coords, origin };
}
