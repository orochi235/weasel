/** The properties that size, place, and move an element, read from CSS and from attributes of the same names: which element
 *  takes which, and what CSS takes for each. */
import { getOwn } from '@weasel-js/registry';
import { isLengthUnit } from './lengthUnits';
import { dimension } from './propertyLengths';

const BOX = ['x', 'y', 'width', 'height'] as const;
/** The geometry each element takes from CSS (SVG 2, "Geometry properties"). */
export const CSS_GEOMETRY: Readonly<Record<string, readonly string[]>> = {
  rect: [...BOX, 'rx', 'ry'], svg: BOX, image: BOX, use: BOX, circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], path: ['d'],
};

/** The path data a CSS `d` value holds: what is inside its `path()`, empty for `none`; null for any other shape. */
export function pathDataOfCss(css: string): string | null {
  const text = css.trim();
  return /^none$/i.test(text) ? '' : /^path\(\s*(?:(?:nonzero|evenodd)\s*,\s*)?(["'])(.*)\1\s*\)$/is.exec(text)?.[2] ?? null;
}

type Refuses = (value: string) => boolean;

/** A CSS length or percentage, where a number with no unit is one only at 0. */
const isLength = (v: string, negative: boolean): boolean => {
  const d = dimension(v);
  return d !== undefined && (negative || d.n >= 0) && (d.unit === '' ? d.n === 0 : d.unit === '%' || isLengthUnit(d.unit));
};
/** A function may be one the reader does not know, so it is never refused. */
const plain = (takes: (v: string) => boolean): Refuses => (v) => !v.includes('(') && !takes(v);
const word = (...words: string[]) => (v: string): boolean => words.includes(v.toLowerCase());

const place = plain((v) => isLength(v, true));
const isSize = word('auto', 'min-content', 'max-content', 'fit-content', 'stretch');
const size = plain((v) => isSize(v) || isLength(v, false));
const isAuto = word('auto');
const radius = plain((v) => isAuto(v) || isLength(v, false));
const isOriginWord = word('left', 'center', 'right', 'top', 'bottom');
/** One part of a `transform-origin`, whose attribute form takes any bare number. */
const isOriginPart = (v: string): boolean => isOriginWord(v) || dimension(v)?.unit === '' || isLength(v, true);

const REFUSES: Readonly<Record<string, Refuses>> = {
  'x': place, 'y': place, 'cx': place, 'cy': place, 'width': size, 'height': size, 'rx': radius, 'ry': radius,
  'r': plain((v) => isLength(v, false)),
  'd': (v) => (/^path\(/i.test(v) || !v.includes('(')) && pathDataOfCss(v) === null,
  'transform': plain(word('none')),
  'transform-box': plain(word('content-box', 'border-box', 'fill-box', 'stroke-box', 'view-box')),
  'transform-origin': plain((v) => v.split(/\s+/).length <= 3 && v.split(/\s+/).every(isOriginPart)),
};

/** Every property that sizes, places, or moves an element. */
export const PLACING_PROPERTIES: readonly string[] = Object.keys(REFUSES);

/** The properties whose attribute is read outside the cascade, wherever it holds nothing for one: geometry and `transform`. */
export const READ_PAST_CASCADE: ReadonlySet<string> = new Set(['transform', ...Object.values(CSS_GEOMETRY).flat()]);

/** Whether CSS drops `prop: value`, no CSS-wide keyword, for a property that sizes, places, or moves an element; false for any other property. */
export const isGeometryInvalid = (prop: string, value: string): boolean => getOwn(REFUSES, prop)?.(value.trim()) ?? false;
