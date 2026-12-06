import { pointSegmentDistance } from '@weasel-js/geom';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { Skin } from './skin';

/**
 * `skin` with `joint`'s weight set on some points: `weights` maps a point's index to the new
 * weight, clamped to 0..1, with NaN taken as 0. On each of those points the other joints are scaled to share what
 * is left, so the point still sums to 1; a point no other joint weighs goes wholly to `joint`,
 * as it would when the skin is applied. Every array comes back `count` long, and a joint left
 * weighing nothing is dropped.
 */
export function setJointWeights(
  skin: Skin,
  count: number,
  joint: string,
  weights: ReadonlyMap<number, number>,
): Skin {
  const next: Record<string, number[]> = {};
  for (const [name, had] of Object.entries(skin)) setOwn(next, name, Array.from({ length: count }, (_, i) => had[i] ?? 0));
  if (!Object.hasOwn(next, joint)) setOwn(next, joint, new Array<number>(count).fill(0));
  const own = getOwn(next, joint)!;
  for (const [i, raw] of weights) {
    if (i < 0 || i >= count) continue;
    // `> 0` rather than `Math.max`, which passes NaN through.
    const w = raw > 0 ? Math.min(1, raw) : 0;
    // Only a weight above 0 counts, as `skinPath` applies them; a negative or NaN one is zeroed.
    let others = 0;
    for (const name in next) {
      if (name === joint) continue;
      const v = next[name][i]!;
      if (v > 0) others += v;
      else next[name][i] = 0;
    }
    if (others > 0) {
      for (const name in next) if (name !== joint) next[name][i] *= (1 - w) / others;
      own[i] = w;
    } else {
      own[i] = w > 0 ? 1 : 0;
    }
  }
  for (const name in next) if (!next[name].some((w) => w > 0)) delete next[name];
  return next;
}

/**
 * What a round brush at `(x, y)` does to one joint's weights: for each point of `coords`
 * within `radius`, a weight falling off linearly from the center. `'add'` raises a point
 * toward 1 and `'remove'` lowers it toward 0; neither moves a point the other way. `current` is the joint's
 * share of each point ({@link jointShares}), not its raw weight. Answers only the points that change, by index,
 * for {@link setJointWeights}. Given `from`, the brush is swept from there to `(x, y)`, and each point's
 * distance is to that segment, so a stroke covers the ground between two pointer samples.
 */
export function brushWeights(
  coords: ArrayLike<number>,
  x: number,
  y: number,
  radius: number,
  current: readonly number[] | undefined,
  mode: 'add' | 'remove',
  from?: { readonly x: number; readonly y: number },
): Map<number, number> {
  const out = new Map<number, number>();
  for (let i = 0; 2 * i + 1 < coords.length; i++) {
    const px = coords[2 * i], py = coords[2 * i + 1];
    const d = from ? pointSegmentDistance(px, py, from.x, from.y, x, y) : Math.hypot(px - x, py - y);
    if (d >= radius) continue;
    const had = current?.[i] ?? 0;
    const want = mode === 'add' ? Math.max(had, 1 - d / radius) : Math.min(had, d / radius);
    if (want !== had) out.set(i, want);
  }
  return out;
}

/**
 * Each of `count` points' share of `joint`, as the skin is applied: its weight over the sum of the point's
 * weights, 0 where nothing weighs it. What {@link brushWeights} compares against, since a skin's weights need
 * not sum to 1.
 */
export function jointShares(skin: Skin, joint: string, count: number): number[] {
  const own = getOwn(skin, joint);
  return Array.from({ length: count }, (_, i) => {
    // Only a weight above 0 moves a point, as `skinPath` applies them: a negative or NaN one counts for nothing.
    let total = 0;
    for (const weights of Object.values(skin)) {
      const w = weights[i]!;
      if (w > 0) total += w;
    }
    const mine = own?.[i]!;
    return total > 0 && mine > 0 ? mine / total : 0;
  });
}
