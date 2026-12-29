import type { ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { dimension } from '../properties/propertyLengths';
import { INTERPOLATIONS } from '../smil/interpolations';
import { pathPartsOf, sameCommands, writePathData } from '../smil/smilPathData';
import { dashesAlike, smilKind, smilValue, type SmilKind } from '../smil/smilValues';
import { blendLengths, lengthTerms } from './lengthSum';

const LENGTHS = new Set(['stroke-width', 'stroke-dashoffset', 'font-size', 'letter-spacing', 'word-spacing']);
/** The kinds whose values blend as numbers or lists once read; `display` and `string` only step. */
const BLENDS: ReadonlySet<SmilKind> = new Set(['opacity', 'pair', 'list', 'dashes', 'color']);

type Length = { terms: NonNullable<ReturnType<typeof lengthTerms>> };
type Read = number | number[] | Length;

/** `v` as `prop` reads it: a number, a list of numbers (a color as RGBA), or a length; null where it does not blend. */
function readOf(prop: string, v: ClipKey['value']): Read | null {
  if (typeof v === 'number') return v;
  if (Array.isArray(v)) return v.every((x) => typeof x === 'number') ? (v as number[]) : null;
  if (typeof v !== 'string') return null;
  const kind = smilKind(prop);
  if (kind === 'number' || LENGTHS.has(prop)) {
    const d = dimension(v.trim());
    if (d?.unit === '') return d.n;
    if (!LENGTHS.has(prop)) {
      const value = smilValue('number', v);
      return typeof value === 'number' ? value : null;
    }
    const terms = lengthTerms(v);
    return terms && { terms };
  }
  if (!BLENDS.has(kind)) return null;
  const read = smilValue(kind, v);
  return typeof read === 'string' ? null : read;
}

/**
 * `a` to `b` of `prop` at `k`, or null where the values do not interpolate. Each end is read as `prop` takes it:
 * colors as RGBA, numbers and percentages of opacity, lengths with their units, path data where its commands match.
 * Null for `none`, a paint server, `currentColor`, or a value that only steps.
 */
export function lerpFor(prop: string, a: ClipKey['value'], b: ClipKey['value'], k: number): ClipKey['value'] | null {
  if (smilKind(prop) === 'display') return null;
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k);
  if (prop === 'd') {
    if (typeof a !== 'string' || typeof b !== 'string') return null;
    const [from, to] = [pathPartsOf(a), pathPartsOf(b)];
    return sameCommands(from, to) ? writePathData(from, from.numbers.map((n, i) => lerp(n, to.numbers[i], k))) : null;
  }
  const [x, y] = [readOf(prop, a), readOf(prop, b)];
  if (x === null || y === null) return null;
  if (typeof x === 'number' && typeof y === 'number') return lerp(x, y, k);
  if (Array.isArray(x) || Array.isArray(y)) {
    if (!Array.isArray(x) || !Array.isArray(y)) return null;
    const kind = smilKind(prop);
    if (kind === 'color') return x.length === 4 && y.length === 4 ? INTERPOLATIONS['svg-color'](x, y, k) : null;
    const dashes = kind === 'dashes' && x.length > 0 && y.length > 0 && x.length !== y.length;
    const [from, to] = dashes ? dashesAlike([x, y], null).values as number[][] : [x, y];
    return from.length === to.length ? from.map((v, i) => lerp(v, to[i], k)) : null;
  }
  return blendLengths(typeof x === 'number' ? x : x.terms, typeof y === 'number' ? y : y.terms, k);
}

/** Scale a stackable delta in its own units. */
export function scaleValueFor(prop: string, value: ClipKey['value'], weight: number): ClipKey['value'] | null {
  const read = readOf(prop, value);
  if (read === null) return null;
  if (typeof read === 'number') return Number.isFinite(read * weight) ? read * weight : null;
  if (Array.isArray(read)) {
    const scaled = read.map((n) => n * weight);
    return scaled.every(Number.isFinite) ? scaled : null;
  }
  return blendLengths(0, read.terms, weight);
}
