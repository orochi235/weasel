import { lerp } from './scalar';

/**
 * The cubic control points that make a curve leave a port along its normal and
 * arrive at the next against that port's normal — what makes a routed edge read
 * as plugged into a box rather than aimed at it.
 *
 * The rule is stated once, over loose components, and published as is from
 * `./nd`; the 2D barrel and `./3d` each wrap it in their own currency. Every
 * operation here is closed on the plane z = 0, so a planar problem answered
 * through the 3D wrapper returns the same numbers as through the 2D one, not an
 * approximation of them.
 */

/** How far a control point reaches toward the other end, as a fraction of the
 *  straight-line distance between the two. */
export const PORT_REACH = 0.4;

/**
 * `[c1, c2]` for the cubic from `a` to `b`.
 *
 * A null normal falls back to a plain lerp along the chord, so that end's tangent
 * is its own leg's direction. Two legs that turn at an unported waypoint therefore
 * kink there; for a smooth join, give the leg out of it a unit tangent as
 * `outNormal` and the leg into it that tangent's negative as `inNormal`.
 *
 * The two ends are not symmetric: `outNormal` points the way the curve departs,
 * while `inNormal` points out of the receiving port, so `c2` is pushed *along* it
 * to arrive against it.
 *
 * Throws a `RangeError` when `b` or a normal has a different number of
 * components than `a`.
 */
export function portControls(
  a: readonly number[],
  b: readonly number[],
  outNormal: readonly number[] | null | undefined,
  inNormal: readonly number[] | null | undefined,
  reach: number = PORT_REACH,
): [number[], number[]] {
  sameSize('portControls', a, 'a', { b, outNormal, inNormal });
  const span = reachOf(a, b, reach);

  const c1: number[] = [];
  const c2: number[] = [];
  for (let i = 0; i < a.length; i++) {
    const ai = a[i]!;
    const bi = b[i]!;
    c1.push(outNormal == null ? toward(ai, bi, reach) : held(ai + outNormal[i]! * span));
    c2.push(inNormal == null ? toward(bi, ai, reach) : held(bi + inNormal[i]! * span));
  }
  return [c1, c2];
}

/** Throws a `RangeError` naming the first of `others` whose length is not `first`'s; a null one is skipped. */
function sameSize(
  fn: string, first: readonly number[], name: string, others: Readonly<Record<string, readonly number[] | null | undefined>>,
): void {
  for (const [key, v] of Object.entries(others)) {
    if (v != null && v.length !== first.length) {
      throw new RangeError(`${fn}: ${key} has ${v.length} components, but ${name} has ${first.length}`);
    }
  }
}

/** `|b − a| · reach`, held to the double range: a chord past that range, or one whose square underflows,
 *  is measured scaled into it, and reach applies before the result is held. */
function reachOf(a: readonly number[], b: readonly number[], reach: number): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = b[i]! - a[i]!;
    sum += d * d;
  }
  if (sum > 1e-290 && sum < Infinity) return held(Math.sqrt(sum) * reach);
  // Halved ends differ by a finite amount however far apart they are.
  const k = sum === Infinity ? 0.5 : 1;
  let scale = 0;
  for (let i = 0; i < a.length; i++) scale = Math.max(scale, Math.abs(b[i]! * k - a[i]! * k));
  if (scale === 0) return 0;
  let unit = 0;
  for (let i = 0; i < a.length; i++) unit += ((b[i]! * k - a[i]! * k) / scale) ** 2;
  return held(scale * Math.sqrt(unit) * (reach / k));
}

/** `from` moved fraction `t` of the way to `to`, finite wherever both are. */
function toward(from: number, to: number, t: number): number {
  const v = lerp(from, to, t);
  return Number.isFinite(v) ? v : from * (1 - t) + to * t;
}

/** `v` held to the double range. */
const held = (v: number): number => Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, v));

/** A port curve sampled into `samples` points, excluding its start. Throws a `RangeError` when `samples` is
 *  not a non-negative safe integer, or when `b` or a normal has a different number of components than `a`. */
export function portCurvePoints(
  a: readonly number[],
  b: readonly number[],
  outNormal: readonly number[] | null | undefined,
  inNormal: readonly number[] | null | undefined,
  samples: number,
  reach: number = PORT_REACH,
): number[][] {
  if (!Number.isSafeInteger(samples) || samples < 0) {
    throw new RangeError(`portCurvePoints: samples must be a non-negative integer, got ${samples}`);
  }
  const [c1, c2] = portControls(a, b, outNormal, inNormal, reach);
  const out: number[][] = [];
  for (let s = 1; s <= samples; s++) out.push(cubicPointAt(a, c1, c2, b, s / samples));
  return out;
}

/** A cubic evaluated at `t`, component-wise, in whatever dimension it was given. Throws a `RangeError` when
 *  the four points do not have the same number of components. */
export function cubicPointAt(
  p0: readonly number[],
  p1: readonly number[],
  p2: readonly number[],
  p3: readonly number[],
  t: number,
): number[] {
  sameSize('cubicPointAt', p0, 'p0', { p1, p2, p3 });
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  const out: number[] = [];
  for (let i = 0; i < p0.length; i++) {
    const v = a * p0[i]! + b * p1[i]! + c * p2[i]! + d * p3[i]!;
    // Points near the double range's ends can round a sum past it.
    out.push(Number.isFinite(v) ? v : held(2 * (a * (p0[i]! / 2) + b * (p1[i]! / 2) + c * (p2[i]! / 2) + d * (p3[i]! / 2))));
  }
  return out;
}
