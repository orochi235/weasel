const TWO_PI = Math.PI * 2;

/** `dh` radians as the shorter arc, in [-π, π]: a half turn keeps its sign. NaN for NaN and ±∞.
 *  geom's `wrapAngle(dh, 'sign')`, kept here because paint does not depend on geom. */
export function shortArc(dh: number): number {
  const r = dh % TWO_PI;
  return r > Math.PI ? r - TWO_PI : r < -Math.PI ? r + TWO_PI : r;
}

/** `t` of the way from angle `a` to `b` in radians, the short way round; exactly `b` at `t = 1`. */
export function lerpAngle(a: number, b: number, t: number): number {
  return t === 1 ? b : a + shortArc(b - a) * t;
}
