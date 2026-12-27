/** The nearest point of the bounded part of a flat: a segment, a face, or any span of ranged directions. */

import { complement, dotv, isFiniteVec, nearestOnFlat, normv, orthonormalize, solveLeastSquares, type Flat, type Vec } from './flat';
import { minNormSolve, nullSpace } from './minNorm';

/** One range per direction of a flat, in multiples of that direction; a direction with none is unbounded. */
export type Span = readonly (readonly [number, number])[];

/** A quantity linear in a point `x`, to be made least: `|Σ_i (x − ref)_i cols_i − rest|`. The longest of `cols` has
 *  length 1. */
export interface Pull {
  cols: readonly Vec[];
  ref: Vec;
  rest: Vec;
}

/** What else {@link nearestInSpanOf} is held to. */
export interface SpanLimits {
  /** A flat the answer lies on, itself inside the bounded one's. */
  within?: Flat;
  /** Made least first; the distance to the point asked about settles what it leaves tied. */
  pull?: Pull | null;
  /** How far the bounded part may miss `within`. Default 1e-6. */
  eps?: number;
}

/** Entries of the solve's matrices are at most about 1; one no larger than this is rounding. */
export const COLLAPSED = 1e-11;

/** `|A u − b|`, with `A` by its columns. */
interface Level {
  cols: Vec[];
  goal: Vec;
}

const maxAbs = (v: Vec): number => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

const combine = (cols: readonly Vec[], u: Vec, size: number): number[] => {
  const out = new Array<number>(size).fill(0);
  cols.forEach((c, j) => { if (u[j] !== 0) for (let i = 0; i < size; i++) out[i] += u[j]! * c[i]!; });
  return out;
};

/** The columns of `rows`' matrix that `free` picks, as rows again. */
const picked = (rows: readonly Vec[], free: readonly number[]): number[][] => rows.map((r) => free.map((j) => r[j]!));

/** The bounds a solve is held at, by coordinate. */
interface Box {
  lo: readonly number[];
  hi: readonly number[];
}

/** The fixed coordinate whose bound most holds `u` back from a lower `|A u − b|`, or -1 when none does. `left` is
 *  `b − A u`; past `worst`, the first such coordinate rather than the most held back, so a tie cannot cycle. */
function heldBack(
  { cols, goal }: Level, rows: readonly Vec[], u: Vec, { lo, hi }: Box, free: readonly number[], fixed: readonly boolean[], left: Vec, worst: boolean,
): number {
  const grade = cols.map((c) => -dotv(c, left));
  const held = free.length > 0 && rows.length > 0
    ? minNormSolve(picked(rows, free), free.map((j) => -grade[j]!), COLLAPSED)
    : rows.map(() => 0);
  const slack = 1e-10 * normv(left) + 1e-14 * (normv(goal) + maxAbs(u));
  let out = -1;
  let most = slack;
  for (let j = 0; j < u.length; j++) {
    if (!fixed[j] || lo[j] === hi[j]) continue;
    const g = grade[j]! + rows.reduce((s, r, i) => s + held[i]! * r[j]!, 0);
    const gain = u[j] === lo[j] ? -g : g;
    if (!(gain > most)) continue;
    out = j;
    if (!worst) return out;
    most = gain;
  }
  return out;
}

/**
 * Moves `u`, inside `box`, to the least `|A u − b|` that keeps every `row · u` as it is. An active set: solve with
 * some coordinates held at a bound, stop at the first bound met and hold it, and let go of one that holds the answer back.
 */
function descend(level: Level, rows: readonly Vec[], u: number[], box: Box): void {
  const k = u.length;
  const { cols, goal } = level;
  const fixed = new Array<boolean>(k).fill(false);
  for (let step = 0; step < 20 + 12 * k; step++) {
    const free = [...u.keys()].filter((j) => !fixed[j]);
    const left = combine(cols, u, goal.length).map((v, i) => goal[i]! - v);
    const ways = nullSpace(picked(rows, free), free.length, COLLAPSED);
    const freeCols = free.map((j) => cols[j]!);
    const y = minNormSolve(ways.map((w) => combine(freeCols, w, goal.length)), left, COLLAPSED);
    const move = combine(ways, y, free.length);
    const tiny = 1e-14 * (maxAbs(move) + maxAbs(u));
    let reach = 1;
    let stop = -1;
    move.forEach((d, n) => {
      const j = free[n]!;
      if (!(Math.abs(d) > tiny)) return;
      const room = Math.max(0, ((d > 0 ? box.hi[j]! : box.lo[j]!) - u[j]!) / d);
      if (room < reach) { reach = room; stop = j; }
    });
    move.forEach((d, n) => {
      const j = free[n]!;
      const to = j === stop ? (d > 0 ? box.hi[j]! : box.lo[j]!) : u[j]! + reach * d;
      u[j] = Math.min(box.hi[j]!, Math.max(box.lo[j]!, to));
    });
    if (stop >= 0) {
      fixed[stop] = true;
      continue;
    }
    const after = combine(cols, u, goal.length).map((v, i) => goal[i]! - v);
    const freed = heldBack(level, rows, u, box, free, fixed, after, step < 4 * k);
    if (freed < 0) return;
    fixed[freed] = false;
  }
}

/** A flat's directions at unit length, as `given` and as `dirs` held to the span their rank counts, with its ranges
 *  to match. `given` is null when no direction depends on the others, so that the two are one. */
function unitSpan(
  f: Flat, span: Span | undefined,
): { given: number[][] | null; dirs: number[][]; size: number[]; box: { lo: number[]; hi: number[] } } {
  const basis = orthonormalize(f.dirs);
  const box = { lo: [] as number[], hi: [] as number[] };
  const size: number[] = [];
  const given = f.dirs.map((d, j) => {
    const m = isFiniteVec(d) ? maxAbs(d) : 0;
    const even = m > 0 ? d.map((v) => v / m) : d.map(() => 0);
    const n = m > 0 ? normv(even) : 1;
    const s = m > 0 ? m * n : 1;
    size.push(s);
    const r = span?.[j];
    box.lo.push(r ? r[0] * s : -Infinity);
    box.hi.push(r ? r[1] * s : Infinity);
    return even.map((v) => v / n);
  });
  // Held to the span `basis` found, so a direction it counts as dependent is exactly so.
  const dirs = given.map((d) => combine(basis, basis.map((q) => dotv(q, d)), d.length));
  return { given: basis.length < dirs.length ? given : null, dirs, size, box };
}

/**
 * The point of `f` nearest `p` whose coordinates along `f.dirs` lie in `span`'s ranges, or null when none of them lies
 * within `eps` of `limits.within`.
 */
export function nearestInSpanOf(f: Flat, p: Vec, span: Span | undefined, limits: SpanLimits = {}): Vec | null {
  const { given, dirs, size, box } = unitSpan(f, span);
  const from = (x: Vec) => x.map((v, i) => v - f.at[i]!);
  const levels: Level[] = [];
  const { within, pull, eps = 1e-6 } = limits;
  if (pull) {
    const past = combine(pull.cols, from(pull.ref), pull.rest.length);
    levels.push({ cols: dirs.map((d) => combine(pull.cols, d, pull.rest.length)), goal: pull.rest.map((v, i) => v + past[i]!) });
  }
  levels.push({ cols: dirs, goal: from(p) });

  const normals = within ? complement(orthonormalize(within.dirs), f.at.length) : [];
  const goal = within ? normals.map((n) => dotv(n, from(within.at))) : [];
  /** Where `u` is, from `f.at`, or null when that misses `within`. */
  const offset = (u: Vec): number[] | null => {
    const off = combine(f.dirs, u.map((v, j) => {
      const r = span?.[j];
      return r && v === box.hi[j] ? r[1] : r && v === box.lo[j] ? r[0] : v / size[j]!;
    }), f.at.length);
    return normv(normals.map((n, i) => dotv(n, off) - goal[i]!)) <= eps ? off : null;
  };
  const solve = (sides: readonly Vec[]): number[] | null => {
    const u = box.lo.map((lo, j) => Math.min(box.hi[j]!, Math.max(lo, 0)));
    const kept: number[][] = [];
    const all = within ? [{ cols: sides.map((d) => normals.map((n) => dotv(n, d))), goal }, ...levels] : levels;
    for (const [n, level] of all.entries()) {
      descend(level, kept, u, box);
      if (n === 0 && within && !offset(u)) return null;
      level.goal.forEach((_, i) => { kept.push(level.cols.map((c) => c[i]!)); });
    }
    return offset(u);
  };
  // A direction counted as dependent still turns a little off the others, and a long range multiplies that: where it
  // carries the answer off `within`, solve again with the directions as they are.
  const off = solve(dirs) ?? (within && given ? solve(given) : null);
  return off && f.at.map((v, i) => v + off[i]!);
}

/** The point of `f` nearest `p` whose coordinates along `f.dirs` lie in
 *  `span`'s ranges: on a segment or a bounded face, where its bounds allow.
 *  A direction with no range is unbounded. With no `span`, `nearestOnFlat`. */
export function nearestInSpan(f: Flat, p: Vec, span?: readonly (readonly [number, number])[]): Vec {
  if (!span) return nearestOnFlat(f, p);
  if (f.dirs.length === 1 && span[0]) return nearestOnSegment(f.at, f.dirs[0]!, p, span[0]);
  // Where the flat's own nearest point is in bounds, as it mostly is, there is nothing to search for.
  const u = solveLeastSquares(f.dirs, p.map((v, i) => v - f.at[i]!));
  if (u.every((c, j) => !span[j] || (c >= span[j][0] && c <= span[j][1]))) {
    return combine(f.dirs, u, f.at.length).map((v, i) => v + f.at[i]!);
  }
  return nearestInSpanOf(f, p, span)!;
}

function nearestOnSegment(at: Vec, dir: Vec, p: Vec, [lo, hi]: readonly [number, number]): Vec {
  const m = maxAbs(dir);
  if (!(m > 0 && m < Infinity)) return at.slice();
  const even = dir.map((v) => v / m);
  const along = dotv(p.map((v, i) => v - at[i]!), even) / dotv(even, even) / m;
  const t = Math.min(hi, Math.max(lo, along));
  return at.map((v, i) => v + t * dir[i]!);
}
