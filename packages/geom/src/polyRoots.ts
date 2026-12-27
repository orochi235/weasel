/** The real roots in [0, 1] of the polynomial `Σ c[i] tⁱ`, ascending: isolated between the roots of its
 *  derivative, where it is monotone, then bisected. At an end or a root of the derivative a value no larger
 *  than the rounding of its own evaluation is a root, so one that touches without crossing is found, once;
 *  two roots too close for the values between them to be told from zero are one. */
export function polynomialRoots01(c: readonly number[]): number[] {
  let n = c.length - 1;
  while (n > 0 && c[n] === 0) n--;
  if (n <= 0) return [];
  if (n === 1) {
    const t = -c[0]! / c[1]!;
    if (t >= 0 && t <= 1) return [t];
  }
  const at = (t: number): number => {
    let v = 0;
    for (let i = n; i >= 0; i--) v = v * t + c[i]!;
    return v;
  };
  /** `at`, as zero where it is within Horner's error bound of it. */
  const settled = (t: number): number => {
    let size = 0;
    for (let i = n; i >= 0; i--) size = size * t + Math.abs(c[i]!);
    const v = at(t);
    return Math.abs(v) <= n * Number.EPSILON * size ? 0 : v;
  };
  const turns = polynomialRoots01(Array.from({ length: n }, (_, i) => c[i + 1]! * (i + 1)));
  const stops = [0, ...turns.filter((t) => t > 0 && t < 1), 1];
  const values = stops.map(settled);
  const out: number[] = [];
  for (let k = 0; k < stops.length; k++) {
    let lo = stops[k]!;
    const flo = values[k]!;
    if (flo === 0) {
      if (k === 0 || values[k - 1] !== 0) out.push(lo);
      continue;
    }
    if (k + 1 === stops.length) break;
    const fhi = values[k + 1]!;
    if (fhi === 0 || (flo < 0) === (fhi < 0)) continue;
    let hi = stops[k + 1]!;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (mid <= lo || mid >= hi) break;
      const f = at(mid);
      if (f === 0) { lo = mid; break; }
      if ((f < 0) === (flo < 0)) lo = mid; else hi = mid;
    }
    out.push(lo);
  }
  return out;
}
