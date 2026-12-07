import { pointSegmentDistance } from '@weasel-js/geom';
import { getOwn, setOwn } from '@weasel-js/registry';
import { peakWeights, type Skin } from './skin';

/**
 * `skin` with `joint`'s weight set on some points: `weights` maps a point's index to the new
 * weight, clamped to 0..1, with NaN taken as 0. An index that is no whole point below `count` is
 * left out. On each of those points the other joints are scaled to share what
 * is left, so the point still sums to 1; a point no other joint weighs goes wholly to `joint`,
 * as it would when the skin is applied, unless `opts.heir` names a joint to take what is left,
 * as a remove brush hands a point to the brushed joint's parent. Every array comes back `count`
 * long, and a joint left weighing nothing is dropped.
 */
export function setJointWeights(
  skin: Skin,
  count: number,
  joint: string,
  weights: ReadonlyMap<number, number>,
  opts?: { readonly heir?: string },
): Skin {
  const next: Record<string, number[]> = {};
  for (const [name, had] of Object.entries(skin)) setOwn(next, name, Array.from({ length: count }, (_, i) => had[i] ?? 0));
  if (!Object.hasOwn(next, joint)) setOwn(next, joint, new Array<number>(count).fill(0));
  const own = getOwn(next, joint)!;
  const heir = opts?.heir !== undefined && opts.heir !== joint ? opts.heir : undefined;
  if (heir !== undefined && !Object.hasOwn(next, heir)) setOwn(next, heir, new Array<number>(count).fill(0));
  const others = Object.entries(next).filter(([name]) => name !== joint).map(([, arr]) => arr);
  for (const [i, raw] of weights) {
    if (!Number.isInteger(i) || i < 0 || i >= count) continue;
    // `> 0` rather than `Math.max`, which passes NaN through.
    const w = raw > 0 ? Math.min(1, raw) : 0;
    if (shareOut(others, i, 1 - w)) own[i] = w;
    else if (heir !== undefined) {
      own[i] = w;
      getOwn(next, heir)![i] = 1 - w;
    } else own[i] = w > 0 ? 1 : 0;
  }
  for (const [name, arr] of Object.entries(next)) if (!arr.some((v) => v > 0)) delete next[name];
  return next;
}

/** Scales point `i` of `arrays` to sum to `left`, each keeping its part of their sum, and answers
 *  whether any weighs the point. Only a weight above 0 counts, as `skinPath` applies them; a negative
 *  or NaN one is zeroed. Each is taken over the largest of them first, so huge weights do not overflow. */
function shareOut(arrays: readonly number[][], i: number, left: number): boolean {
  let peak = 0;
  for (const arr of arrays) {
    if (arr[i]! > peak) peak = arr[i]!;
    else if (!(arr[i]! > 0)) arr[i] = 0;
  }
  if (peak === 0) return false;
  let sum = 0;
  for (const arr of arrays) sum += arr[i]! / peak;
  for (const arr of arrays) arr[i] = (arr[i]! / peak) * (left / sum);
  return true;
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
  const peak = peakWeights(skin, count);
  return Array.from({ length: count }, (_, i) => {
    // Only a weight above 0 moves a point, as `skinPath` applies them: a negative or NaN one counts for nothing.
    let total = 0;
    for (const weights of Object.values(skin)) {
      const w = weights[i]!;
      if (w > 0) total += w / peak[i]!;
    }
    const mine = own?.[i] ?? 0;
    return total > 0 && mine > 0 ? mine / peak[i]! / total : 0;
  });
}
