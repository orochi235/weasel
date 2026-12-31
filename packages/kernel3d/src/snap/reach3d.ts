/** A snap source's reach in a 3D scene: where a gesture can carry a probe without moving it more than the reach on
 *  screen, between the camera's near and far planes. Seen from the camera that is a cone about the probe's ray, or a cylinder under a parallel projection, and
 *  a gesture held to a plane or a line carries the probe only to where that meets it. No distance in world units
 *  bounds it: at a grazing angle a pixel of reach runs many units into the view. */

import type { SnapExtent, SnapProbeAt, SnapReach } from '@weasel-js/core/engine';
import { add, dot, scale, sub, transformPoint4, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import type { ScreenRect } from '../projection/screen';

/** The camera a reach is measured through. */
export interface Lens3d {
  viewProjection: Mat4;
  rect: ScreenRect;
}

/**
 * The cone about one probe. A point `e` from the probe draws within reach of it when `|(x · e, y · e)| ≤ px · (w0 +
 * w · e)`: `x` and `y` are its offset on screen times its clip w, and `w0 + w · e` is that clip w. Both sides are
 * linear in `e`, so it holds for a perspective and a parallel (`w` zero) projection alike.
 */
interface Cone {
  x: Vec3;
  y: Vec3;
  w: Vec3;
  w0: number;
  /** Where the camera draws at all: in front of its near plane and not past its far one. */
  depth: readonly [Side, Side];
}

/** A flat side of a reach: `e` is inside when `normal · e + offset ≥ 0`. */
interface Side {
  normal: Vec3;
  offset: number;
}

interface Reached {
  at: Vec3;
  bounds: SnapExtent<Vec3>;
  /** Flat sides standing outside the cone; null when nothing is in reach. */
  sides: readonly Side[] | null;
}

const AXES = ['x', 'y', 'z'] as const;
const all = (v: number): Vec3 => ({ x: v, y: v, z: v });
const NOWHERE: SnapExtent<Vec3> = { min: all(Infinity), max: all(-Infinity) };

/** The cone's flat sides face these ways, which takes in at most a twelfth more than its round one. */
const FACINGS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);

/** How far in world units a locus may stand off the gesture's plane and still be met (the resolver's tolerance is
 *  1e-6), and the part of a coordinate's size rounding may move it by. */
const OFF_PLANE = 2e-6;
const EPS = 1e-9;

/**
 * The reach `reachPx` through `lens` for a gesture that moves its probes along `dirs`, one or two independent
 * directions. Each probe's answer is worked out once and kept, so one of these serves one source for one frame.
 */
export function createSnapReach3d(lens: Lens3d, dirs: readonly Vec3[], reachPx: number): SnapReach<Vec3> {
  const known = new Map<Vec3, Reached>();
  const reached = ({ at }: SnapProbeAt<Vec3>): Reached => {
    let r = known.get(at);
    if (!r) {
      r = reachedFrom(coneAt(lens, at), at, dirs, reachPx);
      known.set(at, r);
    }
    return r;
  };
  return {
    reachPx,
    reachBounds: (probe) => reached(probe).bounds,
    inReach(probe, target) {
      const { at, bounds, sides } = reached(probe);
      const box = 'min' in target ? target : { min: target, max: target };
      return sides !== null && overlaps(box, bounds) && sides.every((s) => reaches(s, at, box));
    },
  };
}

/** The cone about a probe projectable by `projectThrough`, clipped to visible target depths. */
function coneAt({ viewProjection: m, rect }: Lens3d, at: Vec3): Cone | null {
  if (!(rect.width > 0 && rect.height > 0)) return null;
  const clip = transformPoint4(m, at);
  const [cx, cy, cz, cw] = clip;
  if (!(cz >= -cw && cw > 0)) return null;
  const row = (r: number): Vec3 => ({ x: m[r]!, y: m[4 + r]!, z: m[8 + r]! });
  const z = row(2);
  const w = row(3);
  return {
    x: scale(sub(row(0), scale(w, cx / cw)), rect.width / 2),
    y: scale(sub(row(1), scale(w, cy / cw)), rect.height / 2),
    w,
    w0: cw,
    depth: [{ normal: add(w, z), offset: cw + cz }, { normal: sub(w, z), offset: cw - cz }],
  };
}

function reachedFrom(cone: Cone | null, at: Vec3, dirs: readonly Vec3[], px: number): Reached {
  if (!cone) return { at, bounds: NOWHERE, sides: null };
  const pad = OFF_PLANE + EPS * (1 + Math.max(Math.abs(at.x), Math.abs(at.y), Math.abs(at.z)));
  // With no limit on screen the cone is everything the camera draws the depth of.
  const around = px === Infinity ? [] : FACINGS.map(([c, s]): Side => ({
    normal: sub(scale(cone.w, px), add(scale(cone.x, c), scale(cone.y, s))), offset: px * cone.w0,
  }));
  const sides = [...cone.depth, ...around].map(({ normal, offset }): Side => (
    { normal, offset: offset + pad * (Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z)) }
  ));
  return { at, bounds: boundsOn(cone, at, dirs, px, pad), sides };
}

/** The box about where the cone meets `at` plus any combination of `dirs`. */
function boundsOn(cone: Cone, at: Vec3, dirs: readonly Vec3[], px: number, pad: number): SnapExtent<Vec3> {
  const spread = spreadOn(cone, dirs, px);
  const min = { ...at };
  const max = { ...at };
  for (const axis of AXES) {
    const along = dirs.map((d) => d[axis]);
    const [lo, hi] = along.every((v) => v === 0) ? [0, 0] : spread?.(along) ?? [-Infinity, Infinity];
    min[axis] += lo - pad;
    max[axis] += hi + pad;
  }
  return { min, max };
}

/** Below this fraction of its terms the conic's quadratic part is rounding: the cone's edge runs along the plane. */
const FLAT = 1e-9;

/**
 * How far the cone reaches over the plane or line `dirs` span, from the probe: given the length of each direction
 * along some axis, the least and greatest offset along that axis. Null where it has no end: the plane runs to its
 * horizon within the reach, or the camera sees it edge on.
 *
 * In coordinates `q` along `dirs` the cone is `|Mq|² ≤ px²(w0 + g·q)²`, an ellipse `qᵀAq − 2b·q ≤ px²w0²` while
 * `A = MᵀM − px²ggᵀ` is positive definite.
 */
function spreadOn(cone: Cone, dirs: readonly Vec3[], px: number): ((along: readonly number[]) => readonly [number, number]) | null {
  if (!(px < Infinity)) return null;
  // A line is a plane whose second direction is never taken.
  const line = dirs.length === 1;
  const [d, e] = [dirs[0], dirs[1] ?? dirs[0]];
  if (!d || !e) return () => [0, 0];
  const [dx, dy, dg] = [dot(cone.x, d), dot(cone.y, d), px * dot(cone.w, d)];
  const [ex, ey, eg] = line ? [0, 0, 0] : [dot(cone.x, e), dot(cone.y, e), px * dot(cone.w, e)];
  const a = dx * dx + dy * dy - dg * dg;
  const b = dx * ex + dy * ey - dg * eg;
  const c = line ? 1 : ex * ex + ey * ey - eg * eg;
  const sizeA = dx * dx + dy * dy + dg * dg;
  const sizeC = line ? 1 : ex * ex + ey * ey + eg * eg;
  const det = a * c - b * b;
  if (!(a > FLAT * sizeA && c > FLAT * sizeC && det > FLAT * sizeA * sizeC)) return null;
  const solve = (u: number, v: number) => [(c * u - b * v) / det, (a * v - b * u) / det] as const;
  const r = px * cone.w0;
  const center = solve(r * dg, r * eg);
  const size = r * r + r * (dg * center[0] + eg * center[1]);
  return ([u, v = 0]) => {
    const [su, sv] = solve(u!, line ? 0 : v);
    const mid = u! * center[0] + (line ? 0 : v * center[1]);
    const half = Math.sqrt(Math.max(0, size * (u! * su + (line ? 0 : v * sv))));
    // Near the horizon the solve loses digits; a millionth covers what `FLAT` lets through.
    const slack = 1e-6 * (Math.abs(mid) + half);
    return [mid - half - slack, mid + half + slack];
  };
}

/** Whether two boxes meet, touching included. One with a NaN side meets nothing. */
function overlaps(a: SnapExtent<Vec3>, b: SnapExtent<Vec3>): boolean {
  return AXES.every((k) => a.min[k] <= b.max[k] && a.max[k] >= b.min[k]);
}

/** Whether any of `box` is inside `side`, measured from `at`: whether its corner farthest along the normal is. */
function reaches({ normal, offset }: Side, at: Vec3, box: SnapExtent<Vec3>): boolean {
  let v = offset;
  for (const k of AXES) {
    const n = normal[k];
    // An unbounded side times no slope is nothing, not NaN.
    if (n !== 0) v += n * ((n > 0 ? box.max[k] : box.min[k]) - at[k]);
  }
  return v >= 0;
}
