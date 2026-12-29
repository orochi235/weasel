import type { ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { fixedPx } from '../properties/fontSize';
import { dimension } from '../properties/propertyLengths';
import { INTERPOLATIONS } from '../smil/interpolations';
import { pathPartsOf, sameCommands, writePathData } from '../smil/smilPathData';
import { dashesAlike, smilKind, smilValue, type SmilKind } from '../smil/smilValues';
import { numText } from './easing';

/** Properties read as lengths, which `smilKind` calls plain strings or numbers. */
const LENGTHS = new Set(['letter-spacing', 'word-spacing']);
/** The kinds whose values blend as numbers or lists once read; `display` and `string` only step. */
const BLENDS: ReadonlySet<SmilKind> = new Set(['opacity', 'pair', 'list', 'dashes', 'color']);

type Read = number | number[] | { n: number; unit: string };

/** `unit` as one shared with px: a bare number is px, as SVG reads it. */
const pxUnit = (unit: string): string => (unit === '' ? 'px' : unit);

/** `v` as `prop` reads it: a number, a list of numbers (a color as RGBA), or a length; null where it does not blend. */
function readOf(prop: string, v: ClipKey['value']): Read | null {
  if (typeof v === 'number') return v;
  if (Array.isArray(v)) return v.every((x) => typeof x === 'number') ? (v as number[]) : null;
  if (typeof v !== 'string') return null;
  const kind = smilKind(prop);
  if (kind === 'number' || LENGTHS.has(prop)) {
    const d = dimension(v.trim());
    return d === undefined ? null : d.unit === '' ? d.n : d;
  }
  if (!BLENDS.has(kind)) return null;
  const read = smilValue(kind, v);
  return typeof read === 'string' ? null : read;
}

/** Two lengths in one unit, or null where their units cannot be brought together (an em and a px, say). */
function together(a: { n: number; unit: string }, b: { n: number; unit: string }): [number, number, string] | null {
  const [ua, ub] = [pxUnit(a.unit), pxUnit(b.unit)];
  if (ua === ub) return [a.n, b.n, ua];
  // `rem` is taken against a default size `fixedPx` assumes; only units of a fixed size meet.
  const [pa, pb] = [ua === 'rem' ? undefined : fixedPx(ua), ub === 'rem' ? undefined : fixedPx(ub)];
  return pa === undefined || pb === undefined ? null : [a.n * pa, b.n * pb, 'px'];
}

const asLength = (r: number | { n: number; unit: string }): { n: number; unit: string } => (typeof r === 'number' ? { n: r, unit: '' } : r);

/**
 * `a` to `b` of `prop` at `k`, or null where the values do not interpolate. Each end is read as `prop` takes it:
 * colors as RGBA, numbers and percentages of opacity, lengths with their units, path data where its commands match.
 * Null for `none`, a paint server, `currentColor`, units that cannot be brought together, or a value that only steps.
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
  const both = together(asLength(x), asLength(y));
  return both && `${numText(lerp(both[0], both[1], k))}${both[2]}`;
}
