/**
 * CSS transform lists, read into their primitives and interpolated as CSS Transforms 2 has it:
 * two lists whose functions share a primitive pairwise go function by function, the shorter padded
 * with identities, and from the first pair that does not, the rest of each goes as one matrix,
 * decomposed. Both are carried as numbers that interpolate linearly, so a clip's own lerp plays them.
 */
import { DEG_TO_RAD, multiply, type Affine } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { cssCalls } from '../stylesheets/cssCalls';
import { cssDimension, cssNumber } from '../stylesheets/cssNumber';
import { cssQuantity, cssValueWithin } from '../stylesheets/cssNumeric';
import { readTransformCalls, type TransformCall } from '../geometry/transform';

/** A primitive: `t` translate, `s` scale, `r` rotate, `k` skew, `m` a matrix, and its numbers. */
export type TransformFn = readonly [TransformKind, ...number[]];
export type TransformKind = 't' | 's' | 'r' | 'k' | 'm';

/** What a percentage in a `translate` resolves against. */
export interface TransformBox { width: number; height: number }

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const IDENTITIES: Readonly<Record<TransformKind, TransformFn>> = {
  t: ['t', 0, 0], s: ['s', 1, 1], r: ['r', 0], k: ['k', 0, 0], m: ['m', 1, 0, 0, 1, 0, 0],
};

/** Reads a CSS length that is no percentage in user units; null for anything else. */
export type LengthReader = (raw: string) => number | null;

/** A length in px, or 0, which needs no element to read. */
export const pxLength: LengthReader = (raw) => {
  const d = cssDimension(raw);
  return d && (d.unit === '' || d.unit === 'px') ? d.n : null;
};

/** An angle in degrees, a bare 0 among them; null for anything else. */
const angleOf = (raw: string): number | null => (cssNumber(raw) === 0 ? 0 : cssValueWithin(raw, 'angle'));

const numberOf = (raw: string): number | null => cssValueWithin(raw, 'number');

/** A percentage as a share of 1; null for anything else. */
function percentOf(raw: string): number | null {
  const n = cssValueWithin(raw, 'percentage');
  return n === null ? null : n / 100;
}

/** A length in user units, or a percentage of `extent`, null where that is not known, or a calculation of both. */
export function lengthAlong(raw: string, extent: number | undefined, length: LengthReader): number | null {
  if (raw.includes('(')) {
    const q = cssQuantity(raw, (part) => lengthAlong(part, extent, length));
    return q?.type === 'length' && !q.unknown ? q.v : null;
  }
  const share = percentOf(raw);
  if (share === null) return length(raw);
  return extent === undefined ? null : share * extent;
}

const factor = (raw: string): number | null => numberOf(raw) ?? percentOf(raw);

/** One CSS function's primitive, or null where it is not one this reads. */
function functionOf(name: string, args: readonly string[], box: TransformBox | null, length: LengthReader): TransformFn | null {
  const x = (raw: string) => lengthAlong(raw, box?.width, length);
  const y = (raw: string) => lengthAlong(raw, box?.height, length);
  /** The arguments, from `least` to `most` of them, each as its reader of `by`, the last for any past it, reads it. */
  const read = (least: number, most: number, ...by: ((raw: string) => number | null)[]): number[] | null => {
    if (args.length < least || args.length > most) return null;
    const v = args.map((raw, i) => by[Math.min(i, by.length - 1)](raw));
    return v.every((n) => n !== null) ? v : null;
  };
  const made = (v: number[] | null, fn: (v: number[]) => TransformFn): TransformFn | null => v && fn(v);
  switch (name) {
    case 'translate': return made(read(1, 2, x, y), (v) => ['t', v[0], v[1] ?? 0]);
    case 'translatex': return made(read(1, 1, x), (v) => ['t', v[0], 0]);
    case 'translatey': return made(read(1, 1, y), (v) => ['t', 0, v[0]]);
    case 'scale': return made(read(1, 2, factor), (v) => ['s', v[0], v[1] ?? v[0]]);
    case 'scalex': return made(read(1, 1, factor), (v) => ['s', v[0], 1]);
    case 'scaley': return made(read(1, 1, factor), (v) => ['s', 1, v[0]]);
    case 'skew': return made(read(1, 2, angleOf), (v) => ['k', v[0], v[1] ?? 0]);
    case 'skewx': return made(read(1, 1, angleOf), (v) => ['k', v[0], 0]);
    case 'skewy': return made(read(1, 1, angleOf), (v) => ['k', 0, v[0]]);
    case 'rotate': return made(read(1, 1, angleOf), (v) => ['r', v[0]]);
    case 'matrix': return made(read(6, 6, numberOf), (v) => ['m', ...v]);
    default: return null;
  }
}

/** One function of a `transform` attribute as primitives. */
function attributeFunction({ name, nums }: TransformCall): TransformFn[] {
  switch (name) {
    case 'translate': return [['t', nums[0], nums[1] ?? 0]];
    case 'scale': return [['s', nums[0], nums[1] ?? nums[0]]];
    // About a point, which CSS has no function for.
    case 'rotate': return nums.length === 1 ? [['r', nums[0]]] : [['t', nums[1], nums[2]], ['r', nums[0]], ['t', -nums[1], -nums[2]]];
    case 'skewX': return [['k', nums[0], 0]];
    case 'skewY': return [['k', 0, nums[0]]];
    default: return [['m', ...nums]];
  }
}

/** A `transform` attribute as primitives; null where it is not a list SVG takes. */
export function attributeTransformList(raw: string): TransformFn[] | null {
  const calls = readTransformCalls(raw);
  if ('error' in calls) return null;
  const fns = calls.flatMap(attributeFunction);
  return matrixOfList(fns).every(Number.isFinite) ? fns : null;
}

/**
 * A CSS `transform` as primitives; `none` is none. Percentages are of `box`, and `length` reads any other length. Null
 * where some function is not one a 2D transform list has.
 */
export function transformListOf(raw: string, box: TransformBox | null, length: LengthReader = pxLength): TransformFn[] | null {
  const s = raw.trim();
  if (s === '' || s.toLowerCase() === 'none') return [];
  // CSS takes a bare number for a length only where it is 0.
  const inUnits: LengthReader = (given) => (cssNumber(given) ? null : length(given));
  const fns = cssCalls(s)?.map(({ name, args }) => functionOf(name, args, box, inUnits)) ?? [null];
  return fns.every((fn) => fn !== null) ? fns : null;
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
 * dot product is smaller, and the angle comes from `atan2`, so two of them go the short way only once
 * {@link turnedShort} has moved one. This is not blits' `parts`, which shears by an amount and always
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

/** `to`, numbers of `schema`, with the angle of each decomposed matrix moved by whole turns to within half a turn of
 *  `from`'s, as CSS interpolates two matrices. A `rotate()` goes as far as it says. */
export function turnedShort(schema: string, from: readonly number[], to: readonly number[]): number[] {
  const out = [...to];
  let at = 0;
  for (const code of schema) {
    if (code === 'm' || code === 'M') {
      const angle = at + 2;
      const by = out[angle] - from[angle];
      out[angle] -= Math.sign(by) * Math.ceil(Math.abs(by) / 360 - 0.5) * 360;
    }
    at += arityOf(code);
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

/** Numbers `kind`'s identity has at 1, a scale's, are summed by their excess over it. */
const accumulatedFn = (kind: TransformKind, u: readonly number[], f: readonly number[]): TransformFn =>
  [kind, ...u.map((x, j) => x + f[j] - (kind === 's' ? 1 : 0))];

/** Two matrices accumulated by the parts they decompose into; null where either is singular. */
function accumulatedMatrix(under: Affine, m: Affine): TransformFn | null {
  const u = decomposed(under);
  const f = decomposed(m);
  // The scales are the last two parts.
  return u && f && ['m', ...recomposed(u.map((x, i) => x + f[i] - (i >= 4 ? 1 : 0)))];
}

/**
 * `fns` accumulated onto `under` as CSS Transforms 2 has it: primitive by primitive, the shorter padded with
 * identities, a translate, rotate, or skew summed and a scale by its excess over 1; a matrix by its parts, and so the
 * rest of each list from the first pair that differs. Null where a matrix has no inverse, and so no parts.
 */
export function accumulated(under: readonly TransformFn[], fns: readonly TransformFn[]): TransformFn[] | null {
  const out: TransformFn[] = [];
  const schema = schemaOf(under, fns);
  for (let i = 0; i < schema.length; i++) {
    const code = schema[i];
    const kind = code === 'M' ? 'm' : code as TransformKind;
    const u = under[i] ?? IDENTITIES[kind];
    const f = fns[i] ?? IDENTITIES[kind];
    const fn = code === 'M' ? accumulatedMatrix(matrixOfList(under.slice(i)), matrixOfList(fns.slice(i)))
      : code === 'm' ? accumulatedMatrix(matrixOfFn(u), matrixOfFn(f))
        : accumulatedFn(kind, u.slice(1) as number[], f.slice(1) as number[]);
    if (!fn) return null;
    out.push(fn);
  }
  return out;
}
