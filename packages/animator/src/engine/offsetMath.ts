import { lerp, wrapAngle } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import type { TargetAxes } from '../target';

/**
 * How an animation's offset on a target combines, axis by axis on a plain axis and as a rotation
 * on each of the target's `rotations` blocks: four axes holding a unit quaternion `[x, y, z, w]`.
 *
 * | | plain axis | rotation block |
 * |---|---|---|
 * | shown | committed + offset | offset ⊗ committed |
 * | at rest | 0 | the identity |
 * | `a` then `b` | a + b | a ⊗ b |
 * | share `w` | w·a | `a` turned `w` of its angle |
 *
 * An offset multiplies on the left, so it turns in the frame the committed value is written in.
 * `compose(a, b)` puts `a` outermost, as blits' `quat()` composes voices in the order they were cued.
 *
 * An animation with a destination splits its offset in two, `rest ⊗ move`. The move, what is left of
 * the way its destination moved the committed value, is always the inner end, against that value: so
 * it goes into the committed value, or is covered with it by a hold, with the rest showing on top
 * unchanged. What waits beside a hold is between the two, `rest ⊗ move ⊗ beside ⊗ held`, and takes a
 * stopped rest on its outer end. {@link wholeOffset} and {@link restOffset} join and split the two, and
 * the voices that play them are cued rest first.
 */

/** The first axis of each rotation block, checked against `axes` once; null where it has none. */
export const rotationBlocks = createPart((axes: TargetAxes<unknown>): Int32Array | null => {
  let b: Int32Array | null;
  const r = axes.rotations;
  if (!r || r.length === 0) b = null;
  else {
    const taken = new Uint8Array(axes.count);
    for (const a of axes.angles ?? []) taken[a] = 1;
    for (const at of r) {
      if (!Number.isInteger(at) || at < 0 || at + 4 > axes.count) {
        throw new Error(`animator: a rotation at axis ${at} does not fit in ${axes.count} axes`);
      }
      for (let i = at; i < at + 4; i++) {
        if (taken[i]) throw new Error(`animator: axis ${i} is in two rotations, or a rotation and an angle`);
        taken[i] = 1;
      }
    }
    b = Int32Array.from(r);
  }
  return b;
});

/** `q` (four numbers from `at` in `a`) after `p` (from `bt` in `b`), into `out` from `ot`. `out` may be either. */
export function mul(a: ArrayLike<number>, at: number, b: ArrayLike<number>, bt: number, out: number[] | Float64Array, ot: number): void {
  const ax = a[at]!, ay = a[at + 1]!, az = a[at + 2]!, aw = a[at + 3]!;
  const bx = b[bt]!, by = b[bt + 1]!, bz = b[bt + 2]!, bw = b[bt + 3]!;
  out[ot] = aw * bx + ax * bw + ay * bz - az * by;
  out[ot + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[ot + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[ot + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** The block from `at` in `a`, undone. */
const conj = (a: ArrayLike<number>, at: number): number[] => [-a[at]!, -a[at + 1]!, -a[at + 2]!, a[at + 3]!];

/** The block from `at` in `out` as the short way round: `w` not negative, `q` and `−q` being one rotation. */
function shortest(out: number[] | Float64Array, at: number): void {
  if (out[at + 3]! >= 0) return;
  for (let i = at; i < at + 4; i++) out[i] = -out[i]!;
}

/** The block from `at` in `out`, turned `w` of its angle about its own axis, in place. Exact for any
 *  `w`, past 1 and below 0 alike. */
function turnBy(out: number[] | Float64Array, at: number, w: number): void {
  if (w === 1) return;
  shortest(out, at);
  const x = out[at]!, y = out[at + 1]!, z = out[at + 2]!;
  const s = Math.hypot(x, y, z);
  if (s < 1e-12) { out[at] = 0; out[at + 1] = 0; out[at + 2] = 0; out[at + 3] = 1; return; }
  const half = Math.atan2(s, out[at + 3]!) * w;
  const k = Math.sin(half) / s;
  out[at] = x * k; out[at + 1] = y * k; out[at + 2] = z * k; out[at + 3] = Math.cos(half);
}

/** An offset that moves nothing: 0 on every axis, the identity on each rotation. */
export function zeroOffset(axes: TargetAxes<unknown>): number[] {
  const z = new Array<number>(axes.count).fill(0);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) z[at + 3] = 1;
  return z;
}

/** Whether `a` moves nothing. */
export function isZeroOffset(axes: TargetAxes<unknown>, a: readonly number[]): boolean {
  const blocks = rotationBlocks(axes);
  if (!blocks) return a.every((x) => x === 0);
  const z = zeroOffset(axes);
  return a.every((x, i) => x === z[i] || (blocks.some((at) => i >= at && i < at + 4) && -x === z[i]));
}

/** `a` then `b`: what the two offsets show together. */
export function composeOffsets(axes: TargetAxes<unknown>, a: readonly number[], b: readonly number[]): number[] {
  const out = a.map((x, i) => x + b[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) mul(a, at, b, at, out, at);
  return out;
}

/** `a` with `b` taken off its inner end: what composed before `b` gives `a`. */
export function withoutOffset(axes: TargetAxes<unknown>, a: readonly number[], b: readonly number[]): number[] {
  const out = a.map((x, i) => x - b[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) mul(a, at, conj(b, at), 0, out, at);
  return out;
}

/** An animation's whole offset, from its rest and its move. */
export const wholeOffset = composeOffsets;

/** What is left of an animation's whole offset with its move taken off. */
export const restOffset = withoutOffset;

/** `a` with `b` taken off its outer end: what `b` composed before gives `a`. */
export function offsetUnder(axes: TargetAxes<unknown>, a: readonly number[], b: readonly number[]): number[] {
  const out = a.map((x, i) => x - b[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) mul(conj(b, at), 0, a, at, out, at);
  return out;
}

/** The offset that shows `from` over a committed `to`, the short way round on an angle or a rotation. */
export function offsetBetween(axes: TargetAxes<unknown>, from: readonly number[], to: readonly number[]): number[] {
  const d = withoutOffset(axes, from, to);
  for (const i of axes.angles ?? []) d[i] = wrapAngle(d[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) shortest(d, at);
  return d;
}

/** What `committed` shows with `delta` on it. */
export function applyOffset(axes: TargetAxes<unknown>, committed: readonly number[], delta: readonly number[]): number[] {
  const out = committed.map((x, i) => x + delta[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) mul(delta, at, committed, at, out, at);
  return out;
}

/** `a` scaled by `w`: on a rotation, turned `w` of its angle. */
export function scaleOffset(axes: TargetAxes<unknown>, a: readonly number[], w: number): number[] {
  const out = a.map((x) => x * w);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) { for (let i = at; i < at + 4; i++) out[i] = a[i]!; turnBy(out, at, w); }
  return out;
}

/** `a` scaled axis by axis by `ws`; a rotation turns by its first axis's weight. */
export function scaleOffsetBy(axes: TargetAxes<unknown>, a: readonly number[], ws: readonly number[]): number[] {
  const out = a.map((x, i) => x * ws[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) { for (let i = at; i < at + 4; i++) out[i] = a[i]!; turnBy(out, at, ws[at]!); }
  return out;
}

/** Composes `delta` scaled by `w` into `out` from `ot`, rotation blocks only: `out ← scale(delta, w) ⊗ out`.
 *  Plain axes are the caller's, which adds them in its own loop. `delta` is read from `dt`. */
export function turnInto(
  blocks: Int32Array, out: number[] | Float64Array | Float32Array, ot: number, delta: ArrayLike<number>, dt: number, w = 1,
): void {
  const q = scratch;
  for (const at of blocks) {
    const d = dt + at;
    if (delta[d] === 0 && delta[d + 1] === 0 && delta[d + 2] === 0 && delta[d + 3] === 1) continue;
    for (let i = 0; i < 4; i++) q[i] = delta[d + i]!;
    if (w !== 1) turnBy(q, 0, w);
    mul(q, 0, out, ot + at, q, 4);
    for (let i = 0; i < 4; i++) out[ot + at + i] = q[4 + i]!;
  }
}
const scratch = new Array<number>(8).fill(0);

/** `a`'s angular velocity on each rotation, at rotation `q`: `ω = 2 q⁻¹ ⊗ q′`, its vector part, in
 *  the three axes of the block after `w` is set to 0. Plain axes pass through. */
function angular(blocks: Int32Array, q: readonly number[], v: readonly number[]): number[] {
  const out = v.slice();
  for (const at of blocks) {
    mul(conj(q, at), 0, v, at, out, at);
    for (let i = at; i < at + 3; i++) out[i] = 2 * out[i]!;
    out[at + 3] = 0;
  }
  return out;
}

/**
 * The velocities in `vs` together, at the target's value `q`. Plain axes add. A rotation's
 * velocity is a quaternion's rate of change, and two of those don't add, so each is turned into
 * its angular velocity, those add, and the sum goes back the same way: `q′ = ½ q ⊗ [ω, 0]`.
 */
export function sumVelocities(axes: TargetAxes<unknown>, q: readonly number[], vs: readonly (readonly number[])[]): number[] {
  const blocks = rotationBlocks(axes);
  if (!blocks) {
    const out = vs[0]!.slice();
    for (let j = 1; j < vs.length; j++) for (let i = 0; i < out.length; i++) out[i] = out[i]! + vs[j]![i]!;
    return out;
  }
  const w = new Array<number>(axes.count).fill(0);
  for (const v of vs) {
    const a = angular(blocks, q, v);
    for (let i = 0; i < w.length; i++) w[i] = w[i]! + a[i]!;
  }
  const out = w.slice();
  for (const at of blocks) {
    mul(q, at, w, at, out, at);
    for (let i = at; i < at + 4; i++) out[i] = 0.5 * out[i]!;
  }
  return out;
}

/** Whether the block from `at` in `a` is a unit quaternion, within `eps`. */
export function isUnit(a: readonly number[], at: number, eps = 1e-6): boolean {
  return Math.abs(Math.hypot(a[at]!, a[at + 1]!, a[at + 2]!, a[at + 3]!) - 1) <= eps;
}

/** `row` written to carry on from `prev` without a jump: each rotation takes the sign of the two
 *  (`q` or `−q`, one rotation) nearer `prev`'s. In place. */
export function nearerSign(axes: TargetAxes<unknown>, row: number[], prev: readonly number[]): void {
  const blocks = rotationBlocks(axes);
  if (!blocks) return;
  for (const at of blocks) {
    let d = 0;
    for (let i = at; i < at + 4; i++) d += row[i]! * prev[i]!;
    if (d < 0) for (let i = at; i < at + 4; i++) row[i] = -row[i]!;
  }
}

/** Sets `a`, an offset kept in place, back to moving nothing. */
export function clearOffset(axes: TargetAxes<unknown>, a: number[]): void {
  a.fill(0);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) a[at + 3] = 1;
}

/** Counts `delta` (from `dt`) into `into`, an offset kept in place, or takes it out at `sign` −1. A
 *  rotation composes on the inner end: `into ← into ⊗ delta`, or `⊗ delta⁻¹`. */
export function bumpOffset(
  axes: TargetAxes<unknown>, into: number[], delta: ArrayLike<number>, dt: number, sign: 1 | -1,
): void {
  const blocks = rotationBlocks(axes);
  if (!blocks) {
    for (let i = 0; i < into.length; i++) into[i] = into[i]! + sign * delta[dt + i]!;
    return;
  }
  const was = into.slice();
  for (let i = 0; i < into.length; i++) into[i] = was[i]! + sign * delta[dt + i]!;
  for (const at of blocks) {
    const q = sign > 0 ? [delta[dt + at]!, delta[dt + at + 1]!, delta[dt + at + 2]!, delta[dt + at + 3]!] : conj(delta, dt + at);
    mul(was, at, q, 0, into, at);
  }
}

/** The velocity of `a` then `b`, given each offset and its velocity: `(a ⊗ b)′ = a′ ⊗ b + a ⊗ b′` on a
 *  rotation; on a plain axis the two add. */
export function composeVelocities(
  axes: TargetAxes<unknown>, a: readonly number[], va: readonly number[], b: readonly number[], vb: readonly number[],
): number[] {
  const out = va.map((x, i) => x + vb[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) {
    const p = [0, 0, 0, 0];
    const q = [0, 0, 0, 0];
    for (const at of blocks) {
      mul(va, at, b, at, p, 0);
      mul(a, at, vb, at, q, 0);
      for (let i = 0; i < 4; i++) out[at + i] = p[i]! + q[i]!;
    }
  }
  return out;
}

/** The velocity `b` needs for `a` then `b` to move at `v`, given `a`, its velocity `va`, and `b`:
 *  `b′ = a⁻¹ ⊗ (v − a′ ⊗ b)` on a rotation, `v − va` on a plain axis. */
export function velocityUnder(
  axes: TargetAxes<unknown>, a: readonly number[], va: readonly number[], b: readonly number[], v: readonly number[],
): number[] {
  const out = v.map((x, i) => x - va[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) {
    const p = [0, 0, 0, 0];
    for (const at of blocks) {
      mul(va, at, b, at, p, 0);
      for (let i = 0; i < 4; i++) p[i] = v[at + i]! - p[i]!;
      mul(conj(a, at), 0, p, 0, out, at);
    }
  }
  return out;
}

/** The velocity `a` needs for `a` then `b` to move at `v`, given `a`, `b`, and `b`'s velocity `vb`:
 *  `a′ = (v − a ⊗ b′) ⊗ b⁻¹` on a rotation, `v − vb` on a plain axis. */
export function velocityOver(
  axes: TargetAxes<unknown>, a: readonly number[], b: readonly number[], vb: readonly number[], v: readonly number[],
): number[] {
  const out = v.map((x, i) => x - vb[i]!);
  const blocks = rotationBlocks(axes);
  if (blocks) {
    const p = [0, 0, 0, 0];
    for (const at of blocks) {
      mul(a, at, vb, at, p, 0);
      for (let i = 0; i < 4; i++) p[i] = v[at + i]! - p[i]!;
      mul(p, 0, conj(b, at), 0, out, at);
    }
  }
  return out;
}

/** A target-space derivative expressed over the fixed base of its offset. */
export function offsetVelocity(
  axes: TargetAxes<unknown>, base: readonly number[], velocity: readonly number[],
  start?: { given: readonly number[]; shown: readonly number[] },
): number[] {
  const out = velocity.slice();
  for (const at of rotationBlocks(axes) ?? []) {
    mul(velocity, at, conj(base, at), 0, out, at);
    if (!start) continue;
    let dot = 0;
    for (let i = at; i < at + 4; i++) dot += start.given[i]! * start.shown[i]!;
    if (dot < 0) for (let i = at; i < at + 4; i++) out[i] = -out[i]!;
  }
  return out;
}

/** The derivative of scaling `a` by `ws`, including changes in each rotation's axis. */
export function scaleVelocityBy(
  axes: TargetAxes<unknown>, a: readonly number[], v: readonly number[], ws: readonly number[],
): number[] {
  const out = v.map((x, i) => x * ws[i]!);
  for (const at of rotationBlocks(axes) ?? []) {
    const w = ws[at]!;
    if (w === 1) {
      for (let i = at; i < at + 4; i++) out[i] = v[i]!;
      continue;
    }
    const sign = a[at + 3]! < 0 ? -1 : 1;
    const sin = Math.hypot(a[at]!, a[at + 1]!, a[at + 2]!);
    if (sin < 1e-12) {
      for (let i = at; i < at + 3; i++) out[i] = sign * w * v[i]!;
      out[at + 3] = 0;
      continue;
    }
    const cos = sign * a[at + 3]!;
    const half = w * Math.atan2(sin, cos);
    const sinScaled = Math.sin(half);
    const axis = [sign * a[at]! / sin, sign * a[at + 1]! / sin, sign * a[at + 2]! / sin];
    const along = sign * (axis[0]! * v[at]! + axis[1]! * v[at + 1]! + axis[2]! * v[at + 2]!);
    const angleRate = cos * along - sin * sign * v[at + 3]!;
    for (let i = 0; i < 3; i++) {
      const across = sign * v[at + i]! - axis[i]! * along;
      out[at + i] = across * (sinScaled / sin) + axis[i]! * w * Math.cos(half) * angleRate;
    }
    out[at + 3] = -sinScaled * w * angleRate;
  }
  return out;
}

/** `u` of the way from `a` to `b`, two values of the target: straight on a plain axis, along the
 *  short arc on a rotation. */
export function lerpAxes(axes: TargetAxes<unknown>, a: readonly number[], b: readonly number[], u: number): number[] {
  const out = a.map((x, i) => lerp(x, b[i]!, u));
  const blocks = rotationBlocks(axes);
  if (blocks) {
    for (const at of blocks) {
      const d = conj(a, at);
      mul(b, at, d, 0, d, 0);
      shortest(d, 0);
      turnBy(d, 0, u);
      mul(d, 0, a, at, out, at);
    }
  }
  return out;
}

/** `a` undone: what composed with it moves nothing. */
export function invertOffset(axes: TargetAxes<unknown>, a: readonly number[]): number[] {
  const out = a.map((x) => -x);
  const blocks = rotationBlocks(axes);
  if (blocks) for (const at of blocks) out[at + 3] = a[at + 3]!;
  return out;
}
