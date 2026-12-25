import {
  coordsFrom, mat3, ORIGIN_THRESHOLD, originFor, PATH_L, PATH_M, PATH_Z, worldCoords, type GlMat3, type Path, type PolygonPath,
} from '@weasel-js/geom';
import { resolveSkeleton } from './resolveSkeleton';
import type { Skeleton } from './types';

/**
 * How much each point of a path follows each joint: one array per joint name, indexed by
 * point. Point `i` is the `i`-th coordinate pair of a polygon path's `coords`, so anchors and
 * curve handles are weighted alike; a rect's points are its corners, clockwise from the top
 * left. A joint left out, and an index past an array's end, weigh nothing, as does a key the
 * record inherits rather than owns. Weights need not sum to 1: they are normalized per point
 * as they are applied.
 */
export type Skin = Readonly<Record<string, readonly number[]>>;

/**
 * Each joint's motion since the bind pose, in world space: `world * inverse(restWorld)`.
 * `world` is what `resolveSkeleton` or `Rig.world()` answers. A joint `world` leaves out, or one
 * singular at the bind pose, has no motion in the map; `skinPath` throws only if the skin weighs it.
 */
export function motionsFromRest(
  skeleton: Skeleton,
  world: ReadonlyMap<string, GlMat3>,
): Map<string, GlMat3> {
  const rest = resolveSkeleton(skeleton, {});
  const out = new Map<string, GlMat3>();
  for (const [name, r] of rest) {
    const w = world.get(name);
    if (!w) continue;
    const inverse = mat3.invert(r);
    if (inverse) out.set(name, mat3.multiply(w, inverse));
  }
  return out;
}

const RECT_COMMANDS = new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]);

/** The path whose points a skin indexes: a rect as its four corners. */
export function toSkinPolygon(path: Path): PolygonPath {
  if (path.kind === 'polygon') return path;
  const { x, y, width, height } = path;
  const world = [x, y, x + width, y, x + width, y + height, x, y + height];
  const origin = originFor(world);
  return {
    kind: 'polygon',
    commands: RECT_COMMANDS.slice(),
    coords: coordsFrom(origin, world),
    fillRule: 'nonzero',
    ...(origin ? { origin } : {}),
  };
}

/** Each of `count` points' largest weight above 0, or 0 where none weighs it. A point's weights are
 *  divided by it before they are summed, so weights near the largest a number holds do not
 *  overflow: an average by weight is the same at any scale. */
export function peakWeights(skin: Skin, count: number): Float64Array {
  const peak = new Float64Array(count);
  for (const weights of Object.values(skin)) {
    const n = Math.min(count, weights.length);
    for (let i = 0; i < n; i++) if (weights[i]! > peak[i]!) peak[i] = weights[i]!;
  }
  return peak;
}

/**
 * Bend `path` by linear blend skinning: each point goes where its joints' motions since the
 * bind pose would carry it, averaged by weight. `path` is the shape at the bind pose, in the
 * space `motions` are in; it is not modified. A point no joint weighs stays where it is. Throws
 * for a joint that weighs some point above 0 and has no motion; one that weighs none needs none. The
 * result keeps the bind origin while the moved points fit near it.
 */
export function skinPath(path: Path, skin: Skin, motions: ReadonlyMap<string, GlMat3>): PolygonPath {
  const rest = toSkinPolygon(path);
  const from = worldCoords(rest);
  const count = from.length >> 1;
  const sum = new Float64Array(from.length);
  const total = new Float64Array(count);
  const peak = peakWeights(skin, count);
  for (const [joint, weights] of Object.entries(skin)) {
    const n = Math.min(count, weights.length);
    // A joint that weighs no point, as a saved skin keeps for a joint since removed, needs no motion.
    let weighs = false;
    for (let i = 0; i < n && !weighs; i++) weighs = weights[i]! > 0;
    if (!weighs) continue;
    const m = motions.get(joint);
    if (!m) throw new Error(`skinPath: the skin weighs joint "${joint}", which has no motion (it may be singular at the bind pose).`);
    for (let i = 0; i < n; i++) {
      if (!(weights[i]! > 0)) continue;
      const w = weights[i]! / peak[i]!;
      const x = from[2 * i];
      const y = from[2 * i + 1];
      sum[2 * i] += w * (m[0] * x + m[3] * y + m[6]);
      sum[2 * i + 1] += w * (m[1] * x + m[4] * y + m[7]);
      total[i] += w;
    }
  }
  const moved = new Float64Array(from.length);
  for (let i = 0; i < count; i++) {
    const t = total[i];
    moved[2 * i] = t > 0 ? sum[2 * i] / t : from[2 * i];
    moved[2 * i + 1] = t > 0 ? sum[2 * i + 1] / t : from[2 * i + 1];
  }
  return rebaseSkin(rest, moved);
}

function rebaseSkin({ origin: bindOrigin, ...path }: PolygonPath, moved: Float64Array): PolygonPath {
  const x = bindOrigin?.x ?? 0;
  const y = bindOrigin?.y ?? 0;
  const fitsBind = bindOrigin && moved.every((value, index) =>
    Math.abs(value - (index % 2 === 0 ? x : y)) < ORIGIN_THRESHOLD);
  const origin = fitsBind ? bindOrigin : originFor(moved);
  const rebased = { ...path, coords: coordsFrom(origin, moved), ...(origin ? { origin } : {}) };
  if (x === (origin?.x ?? 0) && y === (origin?.y ?? 0)) return rebased;
  const first = path.commands.findIndex((command) => command !== PATH_Z);
  if (first < 0 || path.commands[first] === PATH_M) return rebased;

  const commands = new Uint8Array(path.commands.length - first + 1);
  commands[0] = PATH_M;
  commands.set(path.commands.subarray(first), 1);
  const coords = new Float32Array(moved.length + 2);
  coords.set(coordsFrom(origin, [x, y]));
  coords.set(rebased.coords, 2);
  const corners = path.corners && [null, ...path.corners];
  return { ...rebased, commands, coords, ...(corners ? { corners } : {}) };
}
