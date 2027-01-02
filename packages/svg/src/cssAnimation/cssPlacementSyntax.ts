/**
 * CSS's grammar of `transform`, its origin and box, and of the geometry it takes from a shape's attributes, by which a declaration is dropped
 * where it is written. It is wider than what the import reads: a value CSS takes and the import does not still stands.
 */
import { getOwn } from '@weasel-js/registry';
import { cssCalls } from '../stylesheets/cssCalls';
import { cssNumber } from '../stylesheets/cssNumber';
import { numeric } from '../stylesheets/cssNumeric';
import { splitSpaces } from '../stylesheets/cssScan';
import { hasSubstitution } from '../stylesheets/cssTokens';
import { supportedLength } from '../properties/lengthSyntax';
import { originPoint } from './cssOriginPoint';
import { transformListOf } from './cssTransformList';
import { pathDataOfCss } from './cssPathValue';

type Takes = (raw: string) => boolean;

const number = numeric(['number']);
const factor = numeric(['number', 'percentage']);
const angle = numeric(['angle']);
const length = numeric(['length']);
const extent = numeric(['length', 'percentage']);
const size = numeric(['length', 'percentage'], 0);
const depth: Takes = (raw) => raw.toLowerCase() === 'none' || numeric(['length'], 0)(raw);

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
  const calls = cssCalls(value);
  return calls !== null && calls.length > 0 && calls.every(({ name, args }) => {
    const fn = getOwn(FUNCTIONS, name);
    return fn !== undefined && args.length >= (fn.least ?? fn.takes.length) && args.length <= fn.takes.length && args.every((a, i) => fn.takes[i](a));
  });
};

const SIZES: ReadonlySet<string> = new Set(['auto', 'min-content', 'max-content', 'fit-content', 'stretch', 'contain']);
/** The functions a size takes beside a calculation; what is inside the last two is not checked. */
const isSizeCall: Takes = (value) => {
  const [call, ...more] = cssCalls(value) ?? [];
  if (!call || more.length > 0) return false;
  return call.name === 'fit-content' ? call.args.length === 1 && size(call.args[0]) : call.name === 'calc-size' || call.name === 'anchor-size';
};
const isSize: Takes = (value) => SIZES.has(value.toLowerCase()) || /^-(?:webkit|moz)-/i.test(value) || size(value) || isSizeCall(value);
const isRadius: Takes = (value) => value.toLowerCase() === 'auto' || size(value);
/** `none`, a `path()`, or a `shape()`, which the import does not read and whose arguments are not checked. */
const isPathValue: Takes = (value) => {
  if (pathDataOfCss(value) !== null) return true;
  const calls = cssCalls(value);
  return calls?.length === 1 && calls[0].name === 'shape';
};

const X_WORDS: ReadonlySet<string> = new Set(['left', 'center', 'right']);
const Y_WORDS: ReadonlySet<string> = new Set(['top', 'center', 'bottom']);
const isOrigin: Takes = (value) => {
  const [a, b, c, ...more] = splitSpaces(value.toLowerCase());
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
/** Whether CSS drops `prop: value` for `transform`, what places it, or geometry; false for any other property. */
export function isPlacementInvalid(prop: string, value: string): boolean {
  const takes = getOwn(GRAMMAR, prop);
  const v = value.trim();
  if (!takes || WIDE.has(v.toLowerCase()) || takes(v)) return false;
  return !hasSubstitution(v);
}


const SAMPLE_BOX = { width: 1, height: 1 };

/** Whether SVG import reads the value of a placement property. */
export function isPlacementRead(prop: string, value: string): boolean {
  const takes = getOwn(GRAMMAR, prop);
  if (!takes) return false;
  const word = value.toLowerCase();
  if (WIDE.has(word)) return true;
  if (!takes(value)) return false;
  if (prop === 'transform') return transformListOf(value, SAMPLE_BOX, supportedLength) !== null;
  if (prop === 'transform-origin') return typeof originPoint(value, SAMPLE_BOX, supportedLength) !== 'string';
  if (prop === 'transform-box') return true;
  if (prop === 'd') return pathDataOfCss(value) !== null;
  if (word === 'auto') return prop === 'width' || prop === 'height' || prop === 'rx' || prop === 'ry';
  return supportedLength(value, true) !== null;
}
