import { wrapAngle, type GlMat3 } from '@weasel-js/geom';
import type { IkLimit } from './solveIk';

type Point = readonly [number, number];

const evaluate = (coefficients: readonly number[], x: number): number =>
  coefficients.reduceRight((value, coefficient) => value * x + coefficient, 0);

/** Between consecutive derivative roots a polynomial is monotone. */
function rootsInUnit(coefficients: readonly number[]): number[] {
  if (coefficients.length <= 1) return [];
  if (coefficients.at(-1) === 0) return rootsInUnit(coefficients.slice(0, -1));
  const derivative = coefficients.slice(1).map((coefficient, i) => coefficient * (i + 1));
  const stops = [-1, ...rootsInUnit(derivative), 1];
  const roots: number[] = [];
  for (let i = 1; i < stops.length; i++) {
    let lo = stops[i - 1];
    let hi = stops[i];
    const low = evaluate(coefficients, lo);
    const high = evaluate(coefficients, hi);
    if (low === 0 && lo > -1) roots.push(lo);
    if (Math.sign(low) * Math.sign(high) >= 0) continue;
    for (let step = 0; step < 44; step++) {
      const mid = (lo + hi) / 2;
      if (Math.sign(evaluate(coefficients, mid)) === Math.sign(low)) lo = mid;
      else hi = mid;
    }
    roots.push((lo + hi) / 2);
  }
  return roots;
}

const polyMul = (a: readonly number[], b: readonly number[]): number[] => {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, k) => { out[i + k] += x * y; }));
  return out;
};

/**
 * Every angle `θ` with `|S (o + R(θ) v)| = d`, where `S` scales by `s` along each axis and `R(θ)` turns by `θ`:
 * the rotations of a two-joint chain's second joint that put its tip `d` from its first joint's pivot, measured in
 * the frame the chain hangs from. `o` is the second joint's offset in the first joint's frame, `v` the tip in the
 * second's frame with its scale applied. Squared, and in the half angle's tangent, it is a quartic, solved on two
 * charts as {@link closestIkAngle} solves its own. A root where the length only touches `d`, at full reach or a
 * full fold, can be missed.
 */
export function elbowAngles(s: Point, o: Point, v: Point, d: number): number[] {
  const k = Math.max(Math.abs(s[0]), Math.abs(s[1]));
  const m = Math.max(Math.abs(o[0]), Math.abs(o[1]), Math.abs(v[0]), Math.abs(v[1]), d / k);
  if (!k || !m) return [];
  const sx = s[0] / k, sy = s[1] / k, ox = o[0] / m, oy = o[1] / m, dd = d / k / m;
  const angles: number[] = [];
  for (const sign of [1, -1]) {
    const vx = (sign * v[0]) / m, vy = (sign * v[1]) / m;
    // With cos = (1 - t²) / D and sin = 2t / D, D = 1 + t²: each coordinate of `o + R v`, times D. The
    // coefficients of D² are [1, 0, 2, 0, 1].
    const x = [ox + vx, -2 * vy, ox - vx];
    const y = [oy + vy, 2 * vx, oy - vy];
    const xx = polyMul(x, x), yy = polyMul(y, y);
    const poly = [1, 0, 2, 0, 1].map((dSquared, i) => sx * sx * xx[i]! + sy * sy * yy[i]! - dd * dd * dSquared);
    const center = sign === 1 ? 0 : Math.PI;
    for (const t of rootsInUnit(poly)) {
      const angle = wrapAngle(center + 2 * Math.atan(t), 'min');
      if (!angles.some((a) => Math.abs(wrapAngle(a - angle, 'min')) <= 1e-12)) angles.push(angle);
    }
  }
  return angles;
}

export function closestIkAngle(
  parent: GlMat3, [x, y]: Point, [gx, gy]: Point, rotation: number, limit: IkLimit | undefined,
): { angle: number; cut: boolean } {
  const ux = parent[0] * x + parent[3] * y;
  const uy = parent[1] * x + parent[4] * y;
  const vx = parent[3] * x - parent[0] * y;
  const vy = parent[4] * x - parent[1] * y;
  const scale = Math.max(Math.abs(ux), Math.abs(uy), Math.abs(vx), Math.abs(vy), Math.abs(gx), Math.abs(gy));
  if (!scale) return { angle: rotation, cut: false };
  const u = [ux / scale, uy / scale];
  const v = [vx / scale, vy / scale];
  const w = [gx / scale, gy / scale];
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1];
  const uv = dot(u, v);
  const difference = dot(v, v) - dot(u, u);
  const wu = dot(w, u);
  const wv = dot(w, v);
  const candidates = [rotation];
  if (Math.abs(uv) + Math.abs(difference) <= 1e-12 * (dot(u, u) + dot(v, v))) {
    if (wu || wv) candidates.push(wrapAngle(rotation + Math.atan2(wv, wu), 'min'));
  } else {
    // Two half-angle charts keep the stationary-point polynomial on [-1, 1].
    for (const sign of [1, -1]) {
      const a = sign * wu;
      const b = sign * wv;
      const roots = rootsInUnit([uv - b, 2 * (difference + a), -6 * uv, 2 * (a - difference), uv + b]);
      const center = sign === 1 ? 0 : Math.PI;
      for (const t of [-1, ...roots, 1]) candidates.push(wrapAngle(rotation + center + 2 * Math.atan(t), 'min'));
    }
  }

  const error = (angle: number): number => {
    const delta = angle - rotation;
    const c = Math.cos(delta), s = Math.sin(delta);
    return Math.hypot(u[0] * c + v[0] * s - w[0], u[1] * c + v[1] * s - w[1]);
  };
  let angle = rotation;
  let best = error(angle);
  let free = best;
  if (limit) candidates.push(limit.min, limit.max);
  for (const candidate of candidates) {
    const distance = error(candidate);
    free = Math.min(free, distance);
    const within = !limit || (candidate >= limit.min && candidate <= limit.max);
    // Nearer by rounding alone is no nearer: where every angle is as near, the joint keeps its rotation.
    if (within && distance < best - 1e-12) {
      angle = candidate;
      best = distance;
    }
  }
  return { angle, cut: best - free > 1e-12 };
}
