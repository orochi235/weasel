/**
 * How a stroke read during a parse has been moved since its element's own
 * user space: the linear part of the transforms baked into it, and how much
 * they scaled its lengths. Its marker references are still ids then, and a
 * browser draws a marker inside the element's user space, so a
 * `userSpaceOnUse` one scales with those transforms and one at a fixed angle
 * turns with them. `ingestMarkers` reads both once the tree is built.
 */
import { multiply, type Affine } from '@weasel-js/geom';

interface Baked { scale: number; linear: Affine }

const UNMOVED: Baked = { scale: 1, linear: [1, 0, 0, 1, 0, 0] };

const baked = new WeakMap<object, Baked>();

/** The factor `stroke`'s lengths were scaled by since they were read; 1 when never. */
export const userScaleOf = (stroke: object): number => (baked.get(stroke) ?? UNMOVED).scale;

/** The linear part of what was baked into `stroke` since it was read; the identity when nothing was. */
export const userLinearOf = (stroke: object): Affine => (baked.get(stroke) ?? UNMOVED).linear;

/** `to`, a copy of `from` taken through `m` with its lengths scaled `by`, carrying what `from` holds. */
export function carryUserScale<T extends object>(from: object, to: T, by = 1, m: Affine = [by, 0, 0, by, 0, 0]): T {
  const held = baked.get(from) ?? UNMOVED;
  const linear = multiply([m[0], m[1], m[2], m[3], 0, 0], held.linear);
  if (held !== UNMOVED || by !== 1 || linear.some((n, i) => n !== UNMOVED.linear[i])) baked.set(to, { scale: held.scale * by, linear });
  return to;
}
