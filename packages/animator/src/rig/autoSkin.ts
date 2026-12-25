import { mat3, pointSegmentDistance, worldCoords, type Path } from '@weasel-js/geom';
import { resolveSkeleton } from './resolveSkeleton';
import { toSkinPolygon, type Skin } from './skin';
import type { Skeleton } from './types';

/** Options for `autoSkin`. */
export interface AutoSkinOptions {
  /** How fast a bone's pull falls off with distance: a weight is `1 / distance ** power`.
   *  Higher keeps the bend closer to the joint. Default 4. */
  power?: number;
  /** The most joints a point follows; the nearest are kept. Default 2. */
  max?: number;
}

interface Bone {
  joint: string;
  /** Flat `x0, y0, x1, y1` per segment, from the joint to each of its children. */
  segments: number[];
}


/** A joint's bones run to its children. A joint with no child has none, being where its
 *  parent's bone ends, unless it has no parent either. */
function bonesOf(skeleton: Skeleton): Bone[] {
  const world = resolveSkeleton(skeleton, {});
  const at = new Map<string, [number, number]>();
  for (const [name, m] of world) at.set(name, mat3.transformPoint(m, 0, 0));
  const bones = new Map<string, Bone>();
  for (const joint of skeleton.joints) {
    if (joint.parent == null) continue;
    let bone = bones.get(joint.parent);
    if (!bone) {
      bone = { joint: joint.parent, segments: [] };
      bones.set(joint.parent, bone);
    }
    bone.segments.push(...at.get(joint.parent)!, ...at.get(joint.name)!);
  }
  for (const joint of skeleton.joints) {
    if (joint.parent != null || bones.has(joint.name)) continue;
    const [x, y] = at.get(joint.name)!;
    bones.set(joint.name, { joint: joint.name, segments: [x, y, x, y] });
  }
  // Skeleton order, so a tie between bones goes to the one nearer the root.
  return skeleton.joints.flatMap((joint) => bones.get(joint.name) ?? []);
}

/** How far apart two distances can be and still be one, for `coords` (a path's stored float32 offsets from its origin)
 *  measured against bones whose ends are at `bones`, in doubles: a few float32 steps at the coords' magnitude, where
 *  a point drawn on a joint lands, plus double rounding at the magnitude of everything measured. */
function tieTolerance(stored: ArrayLike<number>, world: ArrayLike<number>, bones: readonly Bone[]): number {
  let local = 0;
  for (let i = 0; i < stored.length; i++) local = Math.max(local, Math.abs(stored[i]!));
  let far = 0;
  for (let i = 0; i < world.length; i++) far = Math.max(far, Math.abs(world[i]!));
  for (const bone of bones) for (const v of bone.segments) far = Math.max(far, Math.abs(v));
  return 4 * 2 ** -23 * local + 16 * Number.EPSILON * far;
}

/**
 * Weights for `path` from how far each of its points is from each bone of `skeleton` at the
 * bind pose. `path` is in the skeleton's space. A point on one bone follows that bone alone; a point on
 * several (where a parent's bone meets a child's) is shared evenly among them. Distances within rounding of
 * the nearest count as tied with it, so a point drawn on a joint is on both its bones wherever the joint is,
 * and `power: Infinity` puts each point wholly on its nearest bone, sharing a tie.
 */
export function autoSkin(path: Path, skeleton: Skeleton, options: AutoSkinOptions = {}): Skin {
  const power = options.power ?? 4;
  const max = Math.max(1, options.max ?? 2);
  const bones = bonesOf(skeleton);
  const polygon = toSkinPolygon(path);
  const coords = worldCoords(polygon);
  const tolerance = tieTolerance(polygon.coords, coords, bones);
  const count = coords.length >> 1;
  const out = new Map<string, number[]>();
  const distance = new Float64Array(bones.length);
  const order = bones.map((_, b) => b);

  for (let i = 0; i < count; i++) {
    const px = coords[2 * i];
    const py = coords[2 * i + 1];
    let nearest = Infinity;
    for (let b = 0; b < bones.length; b++) {
      const s = bones[b].segments;
      let d = Infinity;
      for (let k = 0; k < s.length; k += 4) d = Math.min(d, pointSegmentDistance(px, py, s[k], s[k + 1], s[k + 2], s[k + 3]));
      distance[b] = d;
      nearest = Math.min(nearest, d);
    }
    // A tie decided by rounding is a tie: it is shared, and `max` breaks it toward the root.
    for (let b = 0; b < bones.length; b++) if (distance[b] - nearest <= tolerance) distance[b] = nearest;
    order.sort((a, b) => distance[a] - distance[b] || a - b);
    const kept = order.slice(0, max);
    const onBone = nearest <= tolerance;
    let total = 0;
    const raw = kept.map((b) => {
      // A tied bone weighs 1 outright: `(1) ** Infinity` is NaN.
      const w = distance[b] === nearest ? 1 : onBone ? 0 : (nearest / distance[b]) ** power;
      total += w;
      return w;
    });
    kept.forEach((b, k) => {
      if (raw[k] === 0) return;
      let weights = out.get(bones[b].joint);
      if (!weights) {
        weights = new Array<number>(count).fill(0);
        out.set(bones[b].joint, weights);
      }
      weights[i] = raw[k] / total;
    });
  }
  return Object.fromEntries(out);
}
