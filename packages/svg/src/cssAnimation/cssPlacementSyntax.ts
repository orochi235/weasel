/**
 * CSS's grammar of `transform`, its origin and box, and of the geometry it takes from a shape's attributes, by which a declaration is dropped
 * where it is written. It is wider than what the import reads: a value CSS takes and the import does not still stands.
 */
import { getOwn } from '@weasel-js/registry';
import { isLengthUnit } from '../properties/lengthUnits';
import { cssDimension, cssNumber } from '../stylesheets/cssNumber';
import { splitTopLevel } from '../stylesheets/cssScan';
import { closeOf, cssTokens, tokenAt } from '../stylesheets/cssTokens';
import { pathDataOfCss } from './cssPathValue';

/** One function of a CSS `transform`, its name lowercase and its arguments as written. */
export interface CssTransformCall { readonly name: string; readonly args: readonly string[] }

/** The functions of the CSS `transform` `raw`, which nothing but white space parts; null where it holds anything else. */
export function cssTransformCalls(raw: string): CssTransformCall[] | null {
  const out: CssTransformCall[] = [];
  for (let t = tokenAt(raw, 0); t;) {
    let next = t.end;
    if (t.kind === 'function') {
      const close = closeOf(raw, t.start);
      next = close ?? raw.length;
      out.push({ name: t.value.toLowerCase(), args: splitTopLevel(raw.slice(t.end, close === null ? next : close - 1), ',').map((a) => a.trim()) });
    } else if (t.kind !== 'space' && t.kind !== 'comment') return null;
    t = tokenAt(raw, next);
  }
  return out;
}

type Takes = (raw: string) => boolean;

/** A function in place of a number, such as `calc()`, whose own arguments are not checked. */
const computed: Takes = (raw) => raw.includes('(');

/** Whether `raw` is a number whose unit `takes`, or a function that computes one. */
const numeric = (takes: (unit: string, n: number) => boolean): Takes => (raw) => {
  const d = cssDimension(raw);
  return d ? takes(d.unit, d.n) : computed(raw);
};

const number = numeric((unit) => unit === '');
const factor = numeric((unit) => unit === '' || unit === '%');
const angle = numeric((unit, n) => (unit === '' ? n === 0 : ['deg', 'grad', 'rad', 'turn'].includes(unit)));
const length = numeric((unit, n) => (unit === '' ? n === 0 : isLengthUnit(unit)));
const extent = numeric((unit, n) => unit === '%' || (unit === '' ? n === 0 : isLengthUnit(unit)));
const size = numeric((unit, n) => n >= 0 && (unit === '%' || (unit === '' ? n === 0 : isLengthUnit(unit))));
const depth: Takes = (raw) => raw.toLowerCase() === 'none' || numeric((unit, n) => n >= 0 && (unit === '' ? n === 0 : isLengthUnit(unit)))(raw);

/** The arguments each transform function takes, and how many of them it needs where that is not all. */
const FUNCTIONS: Readonly<Record<string, { takes: readonly Takes[]; least?: number }>> = {
  'matrix': { takes: Array<Takes>(6).fill(number) }, 'matrix3d': { takes: Array<Takes>(16).fill(number) },
  'translate': { takes: [extent, extent], least: 1 }, 'translatex': { takes: [extent] }, 'translatey': { takes: [extent] },
  'translatez': { takes: [length] }, 'translate3d': { takes: [extent, extent, length] },
  'scale': { takes: [factor, factor], least: 1 }, 'scalex': { takes: [factor] }, 'scaley': { takes: [factor] },
  'scalez': { takes: [factor] }, 'scale3d': { takes: [factor, factor, factor] },
  'rotate': { takes: [angle] }, 'rotatex': { takes: [angle] }, 'rotatey': { takes: [angle] }, 'rotatez': { takes: [angle] },
  'rotate3d': { takes: [number, number, number, angle] },
  'skew': { takes: [angle, angle], least: 1 }, 'skewx': { takes: [angle] }, 'skewy': { takes: [angle] },
  'perspective': { takes: [depth] },
};

const isTransform: Takes = (value) => {
  if (value.toLowerCase() === 'none') return true;
  const calls = cssTransformCalls(value);
  return calls !== null && calls.length > 0 && calls.every(({ name, args }) => {
    const fn = getOwn(FUNCTIONS, name);
    return fn !== undefined && args.length >= (fn.least ?? fn.takes.length) && args.length <= fn.takes.length && args.every((a, i) => fn.takes[i](a));
  });
};

const SIZES: ReadonlySet<string> = new Set(['auto', 'min-content', 'max-content', 'fit-content', 'stretch', 'contain']);
const isSize: Takes = (value) => SIZES.has(value.toLowerCase()) || /^-(?:webkit|moz)-/i.test(value) || size(value);
const isRadius: Takes = (value) => value.toLowerCase() === 'auto' || size(value);
/** `none`, a `path()`, or another function, a shape the import does not read. */
const isPathValue: Takes = (value) => pathDataOfCss(value) !== null || (computed(value) && !/^path\(/i.test(value));

const X_WORDS: ReadonlySet<string> = new Set(['left', 'center', 'right']);
const Y_WORDS: ReadonlySet<string> = new Set(['top', 'center', 'bottom']);
const isOrigin: Takes = (value) => {
  const [a, b, c, ...more] = splitTopLevel(value.toLowerCase().replace(/\s/g, ' '), ' ').filter(Boolean);
  if (more.length > 0 || (c !== undefined && !length(c))) return false;
  if (b === undefined) return X_WORDS.has(a) || Y_WORDS.has(a) || extent(a);
  return ((X_WORDS.has(a) || extent(a)) && (Y_WORDS.has(b) || extent(b))) || (Y_WORDS.has(a) && X_WORDS.has(b));
};
const BOXES: ReadonlySet<string> = new Set(['content-box', 'border-box', 'fill-box', 'stroke-box', 'view-box']);

/** The attribute `transform-origin`, whose bare numbers are user units, as CSS writes it. */
export const originAttributeAsCss = (raw: string): string => raw.trim().split(/\s+/).map((part) => (cssNumber(part) ? `${part}px` : part)).join(' ');

const GRAMMAR: Readonly<Record<string, Takes>> = {
  'transform': isTransform, 'transform-origin': isOrigin, 'transform-box': (value) => BOXES.has(value.toLowerCase()), 'd': isPathValue, 'x': extent, 'y': extent, 'cx': extent, 'cy': extent,
  'r': size, 'rx': isRadius, 'ry': isRadius, 'width': isSize, 'height': isSize,
};

/** Every property that sizes, places, or moves an element. */
export const PLACING_PROPERTIES: readonly string[] = Object.keys(GRAMMAR);

const WIDE: ReadonlySet<string> = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);
/** The functions CSS puts a value in place of only once it computes it, so nothing around one is checked before. */
const SUBSTITUTED: ReadonlySet<string> = new Set(['var', 'env', 'attr', 'if']);

/** Whether CSS drops `prop: value` for `transform`, what places it, or geometry; false for any other property. */
export function isPlacementInvalid(prop: string, value: string): boolean {
  const takes = getOwn(GRAMMAR, prop);
  const v = value.trim();
  if (!takes || WIDE.has(v.toLowerCase()) || takes(v)) return false;
  return ![...cssTokens(v)].some((t) => t.kind === 'function' && SUBSTITUTED.has(t.value.toLowerCase()));
}
