/**
 * The values a SMIL animation moves through, read for the attribute it animates: numbers, number
 * lists, colors as RGBA in 0..1, path data, and strings that only step.
 */
import { tryParseColor } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';
import { PATH_NUMBERS } from './smilPathData';

/** A value a SMIL animation takes, as a clip key holds it. */
export type SmilValue = number | number[] | string;

/** How an attribute's values are read and whether they interpolate: an `opacity` as a number or a percentage of 1,
 *  `dashes` as a list where `none` is the empty one, and `display` as 1 where it shows and 0 at `none`, as its clip
 *  target takes it, stepping. */
export type SmilKind = 'number' | 'opacity' | 'list' | 'dashes' | 'color' | 'path' | 'display' | 'string';

const OPACITIES = new Set(['opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity', 'flood-opacity']);
const NUMBERS = new Set([
  'stroke-width', 'stroke-dashoffset',
  'stroke-miterlimit', 'r', 'rx', 'ry', 'cx', 'cy', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'font-size',
  'offset', 'pathLength', 'stdDeviation',
]);
const COLORS = new Set(['fill', 'stroke', 'stop-color', 'color', 'flood-color', 'lighting-color']);
const LISTS = new Set(['points', 'viewBox']);

export function smilKind(attribute: string): SmilKind {
  if (NUMBERS.has(attribute)) return 'number';
  if (OPACITIES.has(attribute)) return 'opacity';
  if (COLORS.has(attribute)) return 'color';
  if (LISTS.has(attribute)) return 'list';
  if (attribute === 'stroke-dasharray') return 'dashes';
  return attribute === 'd' ? 'path' : attribute === 'display' ? 'display' : 'string';
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

function number(raw: string): number | null {
  const s = raw.trim().replace(/px$/i, '');
  const n = NUMBER.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** A list of numbers, as `points` and `stroke-dasharray` write one: a sign or a second decimal point starts the
 *  next number with no separator before it, as in `10-5` or `1.5.5`. Null where anything else is in it. */
export function numberList(raw: string): number[] | null {
  const out: number[] = [];
  for (const token of raw.trim().split(/[\s,]+/).filter(Boolean)) {
    const n = number(token);
    if (n !== null) {
      out.push(n);
      continue;
    }
    const run = token.match(PATH_NUMBERS);
    const ns = run?.join('') === token ? run.map(Number) : [];
    if (ns.length === 0 || !ns.every(Number.isFinite)) return null;
    out.push(...ns);
  }
  return out.length > 0 ? out : null;
}

/** One value as `kind` reads it, or null where it cannot: a length in a unit other than px, a
 *  paint that is no color (`none`, a gradient), a list with a non-number in it. */
export function smilValue(kind: SmilKind, raw: string): SmilValue | null {
  switch (kind) {
    case 'number': return number(raw);
    case 'opacity': {
      const percent = /^\s*(.*)%\s*$/.exec(raw);
      const n = number(percent ? percent[1] : raw);
      return n !== null && percent ? n / 100 : n;
    }
    case 'list': return numberList(raw);
    case 'dashes': return raw.trim() === 'none' ? [] : numberList(raw);
    case 'color': {
      if (/^\s*currentcolor\s*$/i.test(raw)) return null;
      const rgba = tryParseColor(raw.trim());
      return rgba ? [...rgba] : null;
    }
    case 'display': return raw.trim() === 'none' ? 0 : 1;
    default: return raw.trim();
  }
}

/** The most entries a dash pattern is repeated out to, to match another's length. */
const DASH_LIMIT = 1024;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** `list` repeated until it is `n` long, `n` a multiple of its length: the same dash pattern. */
export const repeatedTo = (list: readonly number[], n: number): number[] => Array.from({ length: n }, (_, i) => list[i % list.length]);

/**
 * A dash track's values and rest as one shape, as CSS interpolates dashes: each pattern repeated out to the least
 * common multiple of their lengths, which draws the same dashes, and `none`, the empty list, as that many zeros, since
 * a pattern summing to 0 draws solid. Patterns whose multiple passes {@link DASH_LIMIT} keep their own lengths.
 */
export function dashesAlike(values: SmilValue[], rest: SmilValue | null): { values: SmilValue[]; rest: SmilValue | null } {
  const lists = [...values, rest].filter((v): v is number[] => Array.isArray(v) && v.length > 0);
  let n = lists.reduce((m, v) => (m * v.length) / gcd(m, v.length), 1);
  const fits = n <= DASH_LIMIT;
  if (!fits) n = Math.max(...lists.map((v) => v.length));
  const alike = (v: SmilValue): SmilValue => {
    if (!Array.isArray(v) || lists.length === 0) return v;
    if (v.length === 0) return new Array<number>(n).fill(0);
    return fits ? repeatedTo(v, n) : v;
  };
  return { values: values.map(alike), rest: rest === null ? null : alike(rest) };
}

/** A value plus `by`, for a `by` animation: numbers and lists of one length add. */
export function addValues(a: SmilValue, b: SmilValue): SmilValue | null {
  if (typeof a === 'number' && typeof b === 'number') return a + b;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => v + b[i]);
  return null;
}

/** `a` plus `k` times `b`, for an additive or accumulating animation: numbers and lists of one length; a color's
 *  channels held to 0..1. Null where they do not add. */
export function addScaled(kind: SmilKind, a: SmilValue, b: SmilValue, k = 1): SmilValue | null {
  const sum = addValues(a, typeof b === 'number' ? b * k : Array.isArray(b) ? b.map((v) => v * k) : b);
  return kind === 'color' && Array.isArray(sum) ? sum.map((v) => Math.min(1, Math.max(0, v))) : sum;
}

/** How far apart two values are, for `calcMode="paced"`: null where they have no distance. */
export function distance(a: SmilValue, b: SmilValue): number | null {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(b - a);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return Math.hypot(...a.map((v, i) => b[i] - v));
  return null;
}

/** Whether every value has the shape of the first, so a track can lerp them. */
export function sameShape(values: readonly SmilValue[]): boolean {
  const [first] = values;
  return values.every((v) => typeof v === typeof first && (!Array.isArray(v) || v.length === (first as number[]).length));
}

/** `<animateTransform>` values as numbers, filled out to the type's arity with SVG's defaults:
 *  `translate` [tx, ty], `scale` [sx, sy], `rotate` [angle, cx, cy], `skewX`/`skewY` [angle]. */
export function transformValue(type: string, raw: string): number[] | null {
  const n = numberList(raw);
  if (!n) return null;
  switch (type) {
    case 'translate': return n.length <= 2 ? [n[0], n[1] ?? 0] : null;
    case 'scale': return n.length <= 2 ? [n[0], n[1] ?? n[0]] : null;
    case 'rotate': return n.length === 1 || n.length === 3 ? [n[0], n[1] ?? 0, n[2] ?? 0] : null;
    case 'skewX': case 'skewY': return n.length === 1 ? n : null;
    default: return null;
  }
}

/** The name an element's `n`th `<animateTransform>` of `type` moves under, counting from 1: the type for the first,
 *  `<type>.<n>` for each after it. */
export const transformKeyOf = (type: string, n: number): string => (n <= 1 ? type : `${type}.${n}`);

/** The type a {@link transformKeyOf} name moves. */
export const transformTypeOf = (key: string): string => key.replace(/\.\d+$/, '');

/** The `<animateTransform>` values of each type that leave a point where it is. */
export const NEUTRAL: Readonly<Record<string, readonly number[]>> = { translate: [0, 0], scale: [1, 1], rotate: [0, 0, 0], skewX: [0], skewY: [0] };

/** A copy of `type`'s neutral values; empty for a type with none. */
export const neutralOf = (type: string): number[] => [...(getOwn(NEUTRAL, type) ?? [])];

/** An element's own `transform`, `raw`, as the values of a `type` animation of it: the type's neutral values where it
 *  has none, and null where it is anything but one function of that type. */
export function ownTransformValue(type: string, raw: string | null): number[] | null {
  const neutral = Object.hasOwn(NEUTRAL, type) ? neutralOf(type) : null;
  if (raw === null || /^\s*(none)?\s*$/i.test(raw)) return neutral;
  const one = /^\s*([a-zA-Z]+)\s*\(([^()]*)\)\s*$/.exec(raw);
  return one && one[1] === type ? transformValue(type, one[2]) : null;
}
