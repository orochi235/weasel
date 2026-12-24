/**
 * CSS transform lists, read into their primitives and interpolated as CSS Transforms 2 has it:
 * two lists whose functions share a primitive pairwise go function by function, the shorter padded
 * with identities, and from the first pair that does not, the rest of each goes as one matrix,
 * decomposed. Both are carried as numbers that interpolate linearly, so a clip's own lerp plays them.
 */
import { DEG_TO_RAD, multiply, type Affine } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';

/** A primitive: `t` translate, `s` scale, `r` rotate, `k` skew, `m` a matrix, and its numbers. */
export type TransformFn = readonly [TransformKind, ...number[]];
export type TransformKind = 't' | 's' | 'r' | 'k' | 'm';

/** What a percentage in a `translate` resolves against. */
export interface TransformBox { width: number; height: number }

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const IDENTITIES: Readonly<Record<TransformKind, TransformFn>> = {
  t: ['t', 0, 0], s: ['s', 1, 1], r: ['r', 0], k: ['k', 0, 0], m: ['m', 1, 0, 0, 1, 0, 0],
};
const NUMBER = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?';

/** An angle in degrees: deg, rad, turn or grad, or a bare number where `bare` allows one. */
function angleOf(raw: string, bare: boolean): number | null {
  const m = new RegExp(`^(${NUMBER})(deg|rad|turn|grad)?$`, 'i').exec(raw);
  if (!m || (!m[2] && !bare && Number(m[1]) !== 0)) return null;
  return Number(m[1]) * { deg: 1, rad: 180 / Math.PI, turn: 360, grad: 0.9 }[(m[2] ?? 'deg').toLowerCase() as 'deg'];
}

/** A length in user units: px or a bare number, or a percentage of `extent`. */
function lengthOf(raw: string, extent: number | undefined): number | null {
  const m = new RegExp(`^(${NUMBER})(px|%)?$`, 'i').exec(raw);
  if (!m) return null;
  if (m[2] !== '%') return Number(m[1]);
  return extent === undefined ? null : (Number(m[1]) / 100) * extent;
}

const plain = (raw: string): number | null => (new RegExp(`^${NUMBER}$`, 'i').test(raw) ? Number(raw) : null);

/** One function's primitives, or null where it is not one this reads. */
function functionOf(name: string, args: string[], box: TransformBox | null, svg: boolean): TransformFn[] | null {
  const x = (i: number) => (args[i] === undefined ? null : lengthOf(args[i], box?.width));
  const y = (i: number) => (args[i] === undefined ? null : lengthOf(args[i], box?.height));
  const a = (i: number) => (args[i] === undefined ? null : angleOf(args[i], svg));
  const all = <T>(v: (T | null)[]): T[] | null => (v.every((n) => n !== null) ? (v as T[]) : null);
  const n = args.length;
  const one = (fn: TransformFn | null): TransformFn[] | null => (fn ? [fn] : null);
  switch (name) {
    case 'translate': { const v = n <= 2 && all([x(0), n > 1 ? y(1) : 0]); return one(v ? ['t', ...v] : null); }
    case 'translatex': { const v = n === 1 && x(0); return one(v !== false && v !== null ? ['t', v, 0] : null); }
    case 'translatey': { const v = n === 1 && y(0); return one(v !== false && v !== null ? ['t', 0, v] : null); }
    case 'scale': { const v = n <= 2 && all(args.map(plain)); return one(v && v.length > 0 ? ['s', v[0], v[1] ?? v[0]] : null); }
    case 'scalex': { const v = n === 1 ? plain(args[0]) : null; return one(v === null ? null : ['s', v, 1]); }
    case 'scaley': { const v = n === 1 ? plain(args[0]) : null; return one(v === null ? null : ['s', 1, v]); }
    case 'skew': { const v = n <= 2 && all([a(0), n > 1 ? a(1) : 0]); return one(v ? ['k', ...v] : null); }
    case 'skewx': { const v = n === 1 ? a(0) : null; return one(v === null ? null : ['k', v, 0]); }
    case 'skewy': { const v = n === 1 ? a(0) : null; return one(v === null ? null : ['k', 0, v]); }
    case 'matrix': { const v = n === 6 && all(args.map(plain)); return one(v ? ['m', ...v] : null); }
    case 'rotate': {
      if (n === 1) return one(a(0) === null ? null : ['r', a(0)!]);
      // SVG's `rotate(a cx cy)`, about a point: CSS has no such function.
      const v = svg && n === 3 ? all([a(0), plain(args[1]), plain(args[2])]) : null;
      return v && [['t', v[1], v[2]], ['r', v[0]], ['t', -v[1], -v[2]]];
    }
    default: return null;
  }
}

/**
 * A `transform` as primitives; `none` is none. `svg` reads the attribute's syntax: bare numbers for
 * angles, `rotate` about a point. Null where some function is not one a 2D transform list has.
 */
export function transformListOf(raw: string, box: TransformBox | null, svg = false): TransformFn[] | null {
  const s = raw.trim();
  if (s === '' || s.toLowerCase() === 'none') return [];
  const out: TransformFn[] = [];
  const re = /\s*([a-z]+)\(([^)]*)\)\s*,?/giy;
  while (re.lastIndex < s.length) {
    const m = re.exec(s);
    if (!m) return null;
    const args = m[2].trim() === '' ? [] : m[2].trim().split(svg ? /\s*,\s*|\s+/ : /\s*,\s*/);
    const fns = functionOf(m[1].toLowerCase(), args, box, svg);
    if (!fns) return null;
    out.push(...fns);
  }
  return out;
}

/** One primitive's matrix. */
export function matrixOfFn(fn: TransformFn): Affine {
  switch (fn[0]) {
    case 't': return [1, 0, 0, 1, fn[1]!, fn[2]!];
    case 's': return [fn[1]!, 0, 0, fn[2]!, 0, 0];
    case 'r': {
      const r = fn[1]! * DEG_TO_RAD;
      return [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
    }
    case 'k': return [1, Math.tan(fn[2]! * DEG_TO_RAD), Math.tan(fn[1]! * DEG_TO_RAD), 1, 0, 0];
    default: return fn.slice(1) as unknown as Affine;
  }
}

/** A list's matrix, its first function outermost. */
export function matrixOfList(fns: readonly TransformFn[]): Affine {
  return fns.reduce<Affine>((m, fn) => multiply(m, matrixOfFn(fn)), IDENTITY);
}

/**
 * `m` as `[tx, ty, angle, skew, sx, sy]`, `m = translate · rotate(angle°) · skewX-by-ratio(skew) · scale`,
 * by CSS Transforms 1's 2D decomposition as Chromium writes it: a flip lands on the axis whose unit
 * dot product is smaller, and the angle comes from `atan2`, so two angles interpolate straight
 * across, never the short way. This is not blits' `parts`, which shears by an amount and always
 * flips y, because the import has to land where a browser does. Null for a singular `m`.
 */
export function decomposed(m: Affine): number[] | null {
  let [a, b, c, d] = m;
  const det = a * d - b * c;
  if (det === 0) return null;
  let sx = det < 0 && a < d ? -1 : 1;
  let sy = det < 0 && !(a < d) ? -1 : 1;
  sx *= Math.hypot(a, b);
  a /= sx;
  b /= sx;
  const shear = a * c + b * d;
  c -= a * shear;
  d -= b * shear;
  sy *= Math.hypot(c, d);
  return [m[4], m[5], Math.atan2(b, a) / DEG_TO_RAD, shear / sy, sx, sy];
}

/** The matrix `decomposed` took apart. */
export function recomposed(p: readonly number[]): Affine {
  const r = p[2] * DEG_TO_RAD;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const [, , , k, sx, sy] = p;
  return [sx * cos, sx * sin, sy * (k * cos - sin), sy * (k * sin + cos), p[0], p[1]];
}

const ARITY: Readonly<Record<string, number>> = { t: 2, s: 2, r: 1, k: 2, m: 6, M: 6 };
const arityOf = (code: string): number => getOwn(ARITY, code) ?? 0;

/** Whether `text` is a schema as {@link schemaOf} writes one; empty is two lists with no functions. */
export const isSchema = (text: string): boolean => [...text].every((code) => getOwn(ARITY, code) !== undefined);

/**
 * How `a` and `b` interpolate, as codes: one per function of the matched prefix, then `M` where the
 * rest of each goes as one matrix. A prefix's `m` and the `M` are decomposed matrices.
 */
export function schemaOf(a: readonly TransformFn[], b: readonly TransformFn[]): string {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i][0] !== b[i][0]) return `${a.slice(0, i).map((f) => f[0]).join('')}M`;
  return (a.length >= b.length ? a : b).map((f) => f[0]).join('');
}

/** `fns` as the numbers `schema` interpolates; null where a matrix in it is singular. */
export function encoded(fns: readonly TransformFn[], schema: string): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < schema.length; i++) {
    const code = schema[i];
    if (code === 'M' || code === 'm') {
      const d = decomposed(code === 'M' ? matrixOfList(fns.slice(i)) : matrixOfFn(fns[i] ?? IDENTITIES.m));
      if (!d) return null;
      out.push(...d);
    } else {
      out.push(...(fns[i] ?? IDENTITIES[code as TransformKind]).slice(1) as number[]);
    }
  }
  return out;
}

/** What `schema`'s numbers are for a list of identities. */
export function neutralOf(schema: string): number[] {
  return encoded([], schema)!;
}

/** The numbers a schema takes. */
export const widthOf = (schema: string): number => [...schema].reduce((n, c) => n + arityOf(c), 0);

/** The matrix `schema`'s numbers stand for, from `at` in `v`. */
export function decoded(schema: string, v: readonly number[], at = 0): Affine {
  let m = IDENTITY;
  let i = at;
  for (const code of schema) {
    const args = v.slice(i, i + arityOf(code));
    i += arityOf(code);
    m = multiply(m, code === 'm' || code === 'M' ? recomposed(args) : matrixOfFn([code as TransformKind, ...args]));
  }
  return m;
}

/** `under` with `fns` composited onto it by `add`: the one list after the other. */
export const added = (under: readonly TransformFn[], fns: readonly TransformFn[]): TransformFn[] => [...under, ...fns];

/**
 * `fns` accumulated onto `under`, primitive by primitive, the shorter padded with identities: a
 * translate, rotate or skew sums, a scale sums its excess over 1. Null where the two lists do not
 * share a primitive at every place, or share a matrix, which accumulates by parts.
 */
export function accumulated(under: readonly TransformFn[], fns: readonly TransformFn[]): TransformFn[] | null {
  const out: TransformFn[] = [];
  for (let i = 0; i < Math.max(under.length, fns.length); i++) {
    const kind = (under[i] ?? fns[i])[0];
    const u = under[i] ?? IDENTITIES[kind];
    const f = fns[i] ?? IDENTITIES[kind];
    if (u[0] !== f[0] || kind === 'm') return null;
    out.push([kind, ...u.slice(1).map((x, j) => (x as number) + (f[j + 1] as number) - (kind === 's' ? 1 : 0))]);
  }
  return out;
}
