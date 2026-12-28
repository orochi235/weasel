/** One segment of a run, given as flat control points, `dim` components each: two for a line, three for a quadratic, four for a cubic. */

/** The point at parameter `t`, three components, those past `dim` 0; written into `out` when given. */
export function bezierPoint(
  c: ArrayLike<number>, dim: number, t: number, out: [number, number, number] = [0, 0, 0],
): [number, number, number] {
  const n = c.length / dim - 1;
  const u = 1 - t;
  if (dim === 2) out[2] = 0;
  if (n === 3) {
    const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
    for (let k = 0; k < dim; k++) out[k] = w0 * c[k] + w1 * c[dim + k] + w2 * c[2 * dim + k] + w3 * c[3 * dim + k];
  } else if (n === 2) {
    const w0 = u * u, w1 = 2 * u * t, w2 = t * t;
    for (let k = 0; k < dim; k++) out[k] = w0 * c[k] + w1 * c[dim + k] + w2 * c[2 * dim + k];
  } else {
    for (let k = 0; k < dim; k++) out[k] = u * c[k] + t * c[dim + k];
  }
  return out;
}

/** The unit direction of travel at parameter `t`, or null for a curve that is one point. Where the derivative
 *  vanishes, the curve's limit: arriving, inside the curve; at an end whose handle is retracted, toward the nearest
 *  control point apart from that end. */
export function bezierDirection(c: ArrayLike<number>, dim: number, t: number): [number, number, number] | null {
  const d = derivativeDirection(c, dim, t);
  if (d) return d;
  if (t > 0 && t < 1) return arrivingDirection(c, dim, t);
  const n = c.length / dim - 1;
  for (let j = 1; j <= n; j++) {
    const v = t <= 0 ? difference(c, dim, 0, j) : difference(c, dim, n - j, n);
    if (v) return v;
  }
  return null;
}

/** The unit vector from control point `a` to control point `b`, or null when they coincide. */
function difference(c: ArrayLike<number>, dim: number, a: number, b: number): [number, number, number] | null {
  const z = dim === 3 ? c[b * dim + 2] - c[a * dim + 2] : 0;
  return unit(c[b * dim] - c[a * dim], c[b * dim + 1] - c[a * dim + 1], z);
}

function unit(x: number, y: number, z: number): [number, number, number] | null {
  const l = Math.hypot(x, y, z);
  return l > 0 ? [x / l, y / l, z / l] : null;
}

export function derivativeDirection(c: ArrayLike<number>, dim: number, t: number, settle = 0): [number, number, number] | null {
  const n = c.length / dim - 1;
  const u = 1 - t;
  // The derivative is the degree-lower curve through the control points' differences.
  let x = 0, y = 0, z = 0;
  for (let k = 0; k < dim; k++) {
    const d0 = c[dim + k] - c[k];
    const d1 = n >= 2 ? c[2 * dim + k] - c[dim + k] : 0;
    const d2 = n === 3 ? c[3 * dim + k] - c[2 * dim + k] : 0;
    const v = n === 1 ? d0 : n === 2 ? u * d0 + t * d1 : u * u * d0 + 2 * u * t * d1 + t * t * d2;
    if (Math.abs(v) <= settle * Math.max(Math.abs(d0), Math.abs(d1), Math.abs(d2))) continue;
    if (k === 0) x = v; else if (k === 1) y = v; else z = v;
  }
  return unit(x, y, z);
}

/** @internal The direction arriving at an interior `t` where the derivative is zero: just before it the derivative points
 *  against the second one, or along the third where that is zero too. */
export function arrivingDirection(c: ArrayLike<number>, dim: number, t: number, leaving = false): [number, number, number] | null {
  const n = c.length / dim - 1;
  if (n < 2) return null;
  // The second derivative reversed.
  const second: [number, number, number] = [0, 0, 0];
  const third: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < dim; k++) {
    const d1 = c[2 * dim + k] - c[dim + k];
    const b0 = c[dim + k] - c[k] - d1;
    const b1 = n === 3 ? d1 - (c[3 * dim + k] - c[2 * dim + k]) : b0;
    const v = (1 - t) * b0 + t * b1;
    if (Math.abs(v) > 8 * Number.EPSILON * Math.max(Math.abs(b0), Math.abs(b1))) second[k] = leaving ? -v : v;
    third[k] = b0 - b1;
  }
  return unit(...second) ?? unit(...third);
}

/** Segment `i` of a run, from point `i` to the next (a closed run's closing edge wrapping to its first), its controls between. */
export function segmentCoords(
  points: ArrayLike<number>, controls: ArrayLike<number> | null | undefined, dim: number, i: number,
): number[] {
  const n = Math.floor(points.length / dim);
  const a = i * dim;
  const b = ((i + 1) % n) * dim;
  const out: number[] = [];
  for (let k = 0; k < dim; k++) out.push(points[a + k]);
  if (controls) for (let k = 0; k < controls.length; k++) out.push(controls[k]);
  for (let k = 0; k < dim; k++) out.push(points[b + k]);
  return out;
}
