/**
 * The values a SMIL animation moves through, read for the attribute it animates: numbers, number
 * lists, colors as RGBA in 0..1, path data, and strings that only step.
 */
import { tryParseColor } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';
import { DEFAULT_FONT_SIZE } from '../properties/fontSize';
import { readDashArray } from '../properties/propertyLengths';
import { readNumbers } from '../geometry/transform';

const quiet = (): void => {};

/** A value a SMIL animation takes, as a clip key holds it. */
export type SmilValue = number | number[] | string;

/** How an attribute's values are read and whether they interpolate: an `opacity` (an opacity, or a gradient stop's
 *  `offset`) as a number or a percentage of 1, a `pair` (one number or two, a filter's per axis) always as both,
 *  `dashes` as a list where `none` is the empty one, and `display` as 1 where it shows and 0 at `none`, as its clip
 *  target takes it, stepping. */
export type SmilKind = 'number' | 'opacity' | 'pair' | 'list' | 'dashes' | 'color' | 'path' | 'display' | 'string';

const OPACITIES = new Set(['opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity', 'flood-opacity', 'offset']);
const NUMBERS = new Set([
  'stroke-width', 'stroke-dashoffset',
  'stroke-miterlimit', 'r', 'rx', 'ry', 'cx', 'cy', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'font-size',
  'pathLength',
]);
const PAIRS = new Set(['stdDeviation', 'baseFrequency', 'radius', 'kernelUnitLength']);
const COLORS = new Set(['fill', 'stroke', 'stop-color', 'color', 'flood-color', 'lighting-color']);
const LISTS = new Set(['points', 'viewBox']);

export function smilKind(attribute: string): SmilKind {
  if (NUMBERS.has(attribute)) return 'number';
  if (OPACITIES.has(attribute)) return 'opacity';
  if (PAIRS.has(attribute)) return 'pair';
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

/** A list of numbers, as `points` and a `transform` write one, or null where anything else is in it, an empty entry
 *  included: read as a static attribute's is. */
export function numberList(raw: string): number[] | null {
  const list = readNumbers(raw);
  return list && list.length > 0 ? list : null;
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
    case 'pair': {
      const n = numberList(raw);
      return n && n.length <= 2 ? [n[0], n[1] ?? n[0]] : null;
    }
    case 'list': return numberList(raw);
    case 'dashes': return dashesValue(raw, DEFAULT_FONT_SIZE);
    case 'color': {
      if (/^\s*currentcolor\s*$/i.test(raw)) return null;
      const rgba = tryParseColor(raw.trim());
      return rgba ? [...rgba] : null;
    }
    case 'display': return /^\s*none\s*$/i.test(raw) ? 0 : 1;
    default: return raw.trim();
  }
}

/** A `stroke-dasharray` value as the static reader takes it, lengths in em at `fontSize` included: `none` in any case
 *  is the empty list, and an odd list is repeated to make the pattern even. Null where it is no dash list. */
export function dashesValue(raw: string, fontSize: number): number[] | null {
  const dashes = readDashArray(raw.trim(), quiet, 'stroke-dasharray', fontSize);
  return dashes === undefined ? null : (dashes ?? []);
}

/** The most entries a dash pattern is repeated out to, to match another's length. */
const DASH_LIMIT = 1024;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** `list` repeated until it is `n` long, `n` a multiple of its length: the same dash pattern. */
export const repeatedTo = (list: readonly number[], n: number): number[] => Array.from({ length: n }, (_, i) => list[i % list.length]);

/**
 * A dash track's values and rest as one shape, as CSS interpolates dashes: each pattern repeated out to the least
 * common multiple of their lengths, which draws the same dashes, and `none`, the empty list, as that many zeros, since
 * a pattern summing to 0 draws solid. Nothing lies between `none` and a pattern, so a track turns from one to the
 * other (`switchedHalfway`) rather than through what is between their numbers. Patterns whose multiple passes {@link DASH_LIMIT} keep their own lengths.
 */
export function dashesAlike(values: SmilValue[], rest: SmilValue | null): { values: SmilValue[]; rest: SmilValue | null } {
  const lists = [...values, rest].filter((v): v is number[] => Array.isArray(v) && v.length > 0);
  let n = lists.reduce((m, v) => (m > DASH_LIMIT ? m : (m * v.length) / gcd(m, v.length)), 1);
  const fits = n <= DASH_LIMIT;
  if (!fits) n = lists.reduce((most, v) => Math.max(most, v.length), 0);
  const alike = (v: SmilValue): SmilValue => {
    if (!Array.isArray(v) || lists.length === 0) return v;
    if (v.length === 0) return new Array<number>(n).fill(0);
    return fits ? repeatedTo(v, n) : v;
  };
  return { values: values.map(alike), rest: rest === null ? null : alike(rest) };
}

/** The kinds whose sum a target holds as it is: a color's is held to its range, which an added hold does not do. */
export const STACKS: ReadonlySet<SmilKind> = new Set(['number', 'opacity', 'pair', 'list']);

/** A value plus `by`, for a `by` animation: numbers and lists of one length add. Null where they do not, or where a
 *  sum leaves the finite range. */
export function addValues(a: SmilValue, b: SmilValue): SmilValue | null {
  if (typeof a === 'number' && typeof b === 'number') return Number.isFinite(a + b) ? a + b : null;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    const sum = a.map((v, i) => v + b[i]);
    return sum.every(Number.isFinite) ? sum : null;
  }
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
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return hypotOf(a.map((v, i) => b[i] - v));
  return null;
}

/** `Math.hypot` of any number of values, scaled by the largest so it neither overflows nor spreads them as arguments. */
function hypotOf(ds: readonly number[]): number {
  let most = 0;
  for (const d of ds) most = Math.max(most, Math.abs(d));
  if (most === 0 || !Number.isFinite(most)) return most;
  let sum = 0;
  for (const d of ds) sum += (d / most) ** 2;
  return most * Math.sqrt(sum);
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

/** The `<animateTransform>` values of each type that leave a point where it is, and an `<animateMotion>`'s (`motion`). */
export const NEUTRAL: Readonly<Record<string, readonly number[]>> = { translate: [0, 0], scale: [1, 1], rotate: [0, 0, 0], skewX: [0], skewY: [0], motion: [0, 0] };

/** An `<animateMotion>`'s value as its target holds it: the point it moves to, and the angle it turns its target to,
 *  which a track of a motion that does not turn leaves out. */
export const MOTION_HELD: readonly number[] = [0, 0, 0];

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
