import type { Flat } from '@weasel-js/geom/nd';
import { add, cross, normalize, sub, type Vec3 } from '@weasel-js/geom/3d';
import { tuple, vec3Of } from './plane';

/**
 * What a 3D snap session reports as `SnapOutcome.landing`: the point a
 * gesture measures from, where it was at press, and the world point the snap
 * put it at. For a move it is the lead node's position; for an insert, the
 * point on the ground the pointer was pressed at.
 *
 * `to` takes a target's own coordinate on every axis that target pins, so a
 * snap to a grid line at 0.5 lands at 0.5 rather than at whatever a screen
 * point cast back onto a plane rounds to. The other axes keep it on the plane
 * or line the gesture moves along.
 */
export interface Landing3d {
  readonly from: Vec3;
  readonly to: Vec3;
}

const AXES = ['x', 'y', 'z'] as const;

/** `landing` as a {@link Landing3d}, or null when it is not one. */
export function landing3dOf(landing: unknown): Landing3d | null {
  if (typeof landing !== 'object' || landing === null) return null;
  const { from, to } = landing as Partial<Landing3d>;
  return isVec3(from) && isVec3(to) ? { from, to } : null;
}

function isVec3(v: unknown): v is Vec3 {
  if (typeof v !== 'object' || v === null) return false;
  const { x, y, z } = v as Partial<Vec3>;
  return typeof x === 'number' && typeof y === 'number' && typeof z === 'number';
}

/** `p` moved the way `from` went to `to`: onto `to` itself when it is `from`. */
export function shiftedBy(p: Vec3, from: Vec3, to: Vec3): Vec3 {
  return p.x === from.x && p.y === from.y && p.z === from.z ? { ...to } : add(p, sub(to, from));
}

/** One candidate a resolution met: the probe it holds and the locus it holds it to. */
interface Met {
  probe: string;
  locus: Flat;
}

/** How small a share of a direction or a normal the axes that settle it may hold: below it, putting a correction back
 *  would move them many times as far as the target was off. */
const MIN_SHARE = 0.1;

/**
 * What the axes `free` must move for `change`, made on the others, to stay along the flat `dirs` spans, or null when
 * they cannot take it: there are none, or the flat runs too nearly across them.
 */
function takenUp(dirs: readonly (readonly number[])[], change: readonly number[], free: readonly number[]): number[] | null {
  if (free.length === 0) return null;
  const [d, e] = dirs.map((v) => normalize(vec3Of(v)));
  if (!d) return null;
  const out = [0, 0, 0];
  if (!e) {
    const along = tuple(d);
    const settling = [0, 1, 2].filter((k) => !free.includes(k));
    const share = settling.reduce((n, k) => n + along[k]! ** 2, 0);
    if (share < MIN_SHARE ** 2) return null;
    const t = settling.reduce((n, k) => n + along[k]! * change[k]!, 0) / share;
    for (const k of free) out[k] = t * along[k]!;
    return out;
  }
  const normal = tuple(normalize(cross(d, e)));
  const share = free.reduce((n, k) => n + normal[k]! ** 2, 0);
  if (share < MIN_SHARE ** 2) return null;
  const off = normal.reduce((n, v, k) => n + v * change[k]!, 0) / share;
  for (const k of free) out[k] = -off * normal[k]!;
  return out;
}

/**
 * Where `from` lands under the resolved move `delta`, a point of the gesture's
 * `input`. An axis no input direction moves along keeps `from`'s value, off by
 * where `input` stands. On an axis a met locus pins — none of its directions
 * leave it — `from` keeps its offset from the pinned probe, which lands on the
 * locus's own coordinate, and the axes no target pins take up the difference,
 * so the move stays on `input`. Where they cannot, the target's coordinate wins.
 */
export function landingOf(
  from: Vec3,
  delta: Vec3,
  input: Flat,
  probes: readonly { id: string; at: Vec3 }[],
  met: readonly Met[],
): Landing3d {
  const to: { -readonly [K in keyof Vec3]: number } = add(from, delta);
  const change = [0, 0, 0];
  const free: number[] = [];
  AXES.forEach((axis, k) => {
    if (input.dirs.every((d) => d[k] === 0)) {
      to[axis] = from[axis] + input.at[k]!;
      return;
    }
    for (const m of met) {
      if (m.locus.dirs.some((d) => d[k] !== 0)) continue;
      const q = probes.find((p) => p.id === m.probe);
      if (!q) continue;
      const pinned = m.locus.at[k]! - (q.at[axis] - from[axis]);
      change[k] = pinned - to[axis];
      to[axis] = pinned;
      return;
    }
    free.push(k);
  });
  const rest = takenUp(input.dirs, change, free);
  if (rest) for (const k of free) to[AXES[k]!] += rest[k]!;
  return { from, to };
}
