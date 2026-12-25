import type { Flat, Vec } from './flat';

/**
 * The line through `about` whose direction, measured in the plane `basis`
 * spans (as an angle from `basis[0]` toward `basis[1]`), is the multiple of
 * `step` nearest the direction from `about` to `toward`: a constrained
 * gesture's input subspace, in any dimension. `basis` is orthonormal, and at a
 * quarter turn the direction is one of its two exactly, signed.
 * Throws a `RangeError` for a `step` that is zero or not finite, which has no
 * multiples to hold the direction to.
 */
export function stepLine(about: Vec, toward: Vec, basis: readonly [Vec, Vec], step: number): Flat {
  if (!Number.isFinite(step) || step === 0) throw new RangeError(`stepLine: step must be finite and nonzero, got ${step}`);
  const [u, v] = basis;
  let a = 0;
  let b = 0;
  for (let i = 0; i < about.length; i++) {
    const d = toward[i] - about[i];
    a += d * u[i];
    b += d * v[i];
  }
  const theta = a === 0 && b === 0 ? 0 : Math.round(Math.atan2(b, a) / step) * step;
  const [c, s] = unitAt(theta);
  return { at: about, dirs: [u.map((x, i) => x * c + v[i] * s)] };
}

/** A cosine or sine this near 0 is a quarter turn's, off by rounding. */
const QUARTER_ROUNDING = 1e-12;

function unitAt(theta: number): readonly [number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  if (Math.abs(c) <= QUARTER_ROUNDING) return [0, Math.sign(s)];
  return Math.abs(s) <= QUARTER_ROUNDING ? [Math.sign(c), 0] : [c, s];
}
