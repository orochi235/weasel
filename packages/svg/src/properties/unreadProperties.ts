/**
 * The presentation properties this parser names and does not read. One that inherits says here what is lost where, since
 * an element that sets it may only hand it to what it holds; `OWN` says what each element does with the rest.
 */
import type { KeyRule } from '@weasel-js/registry';
import { readRatio, readStrokeWidth } from './propertyLengths';
import { cssQuantity } from '../stylesheets/cssNumeric';
import { readPaint } from './propertyPaint';

/** The elements that draw or paint something with a property they inherit. */
export type LeafKind = 'shape' | 'image' | 'text' | 'tspan' | 'gradient';

type Lost = Extract<KeyRule, { lost: string }>;
/** A rule's `unless` or `carries`, told too whether the element has an area to fill, which a line has not. */
type Excuse = (...args: [...Parameters<NonNullable<Lost['unless']>>, fillable?: boolean]) => boolean;

/** An inherited property no element reads: what is lost where one of `on` draws under it, or why nothing is. */
export type InheritedRule = { readonly inert: string; readonly lost?: never; readonly on?: never; readonly unless?: never; readonly carries?: never } | (Omit<Lost, 'unless' | 'carries'> & { readonly on: readonly LeafKind[]; readonly unless?: Excuse; readonly carries?: Excuse });

const TEXT = ['text', 'tspan'] as const;

/** `value` as `paint-order` paints: every part named, those left out after the rest in the order SVG paints them. */
function paintOrder(value: string): string[] {
  const said = value.toLowerCase().split(/\s+/).filter((w) => ['fill', 'stroke', 'markers'].includes(w));
  return [...said, ...['fill', 'stroke', 'markers'].filter((w) => !said.includes(w))];
}

const none = (value: string | undefined): boolean => value === undefined || value.trim().toLowerCase() === 'none';

const quiet = (): void => {};

/** Whether the paint and the opacity in effect for `prop` put down any color, `initial` where none is set. */
function inks(prop: 'fill' | 'stroke', initial: string, get: (key: string) => string | undefined): boolean {
  if (readRatio(get(`${prop}-opacity`) ?? '1') === 0) return false;
  const own = (get(prop) ?? initial).trim();
  const paint = readPaint(own.toLowerCase() === 'currentcolor' ? get('color') ?? 'black' : own, quiet, prop);
  if (paint?.kind === 'solid') return paint.alpha > 0;
  // A paint that cannot be read is painted black, and one from a marker's context is none outside a marker.
  return paint?.kind !== 'none' && paint?.kind !== 'context';
}

/** Whether an element's fill, stroke and heads come out the same in SVG's own order as in `value`'s. */
function paintsInOrder(value: string, get: (key: string) => string | undefined, fillable = true): boolean {
  const order = paintOrder(value);
  const before = (a: string, b: string): boolean => order.indexOf(a) < order.indexOf(b);
  // The cascade holds a font-relative width computed, so the font size plays no part.
  const stroked = inks('stroke', 'none', get) && readStrokeWidth(get('stroke-width') ?? '1', quiet, 'stroke-width', 16) !== 0;
  const filled = fillable && inks('fill', 'black', get);
  const marked = ['marker-start', 'marker-mid', 'marker-end'].some((m) => !none(get(m)));
  return (!filled || !stroked || before('fill', 'stroke')) && (!marked || ((!filled || before('fill', 'markers')) && (!stroked || before('stroke', 'markers'))));
}

const isZero = (value: string): boolean => {
  const q = cssQuantity(value.trim());
  return q?.v === 0 && (!q.unknown || !q.math);
};
const oneOf = (...words: string[]) => (value: string): boolean => words.includes(value.trim().toLowerCase());

/** The `image-rendering` values read as `SvgImageNode.sampling` `'nearest'`. */
const HARD_PIXELS = ['pixelated', 'crisp-edges'] as const;
/** Whether an `image-rendering` in effect shows a picture's pixels as hard squares. */
export const showsHardPixels = (value: string | undefined): boolean => value !== undefined && oneOf(...HARD_PIXELS)(value);

const VERTICAL = { inert: 'turns the glyphs of vertical text, which writing-mode, reported, asks for' } as const;
const HINT = { inert: 'a hint to a renderer about quality or speed' } as const;
const PLACED = { inert: 'lays out text in a box; a <text> is placed by its x and y' } as const;

const face = (what: string) => ({ on: TEXT, lost: `${what} is not read; text is set in its font's ordinary forms` }) as const;

/** The properties that inherit and are not read. */
export const UNREAD_INHERITED = {
  'paint-order': { on: ['shape', ...TEXT], lost: 'paint-order is not read; every fill is painted under its stroke, and every stroke under its markers', unless: paintsInOrder },
  'color-interpolation': { on: ['gradient'], lost: 'color-interpolation is read as sRGB or linearRGB only; gradients blend in sRGB', unless: oneOf('srgb'), carries: oneOf('linearrgb') },
  'image-rendering': {
    on: ['image'], lost: 'image-rendering is read as pixelated or crisp-edges only; pictures are drawn smoothed',
    unless: oneOf('optimizequality', 'smooth', 'high-quality'), carries: oneOf(...HARD_PIXELS),
  },
  'word-spacing': { on: TEXT, lost: 'word-spacing is not read; words are set at the font\'s own spacing', unless: isZero },
  'font-stretch': { on: TEXT, lost: 'font-stretch is not read; text is set at its font\'s normal width', unless: oneOf('100%') },
  'font-size-adjust': { on: TEXT, lost: 'font-size-adjust is not read; text is set at its font-size' },
  'font-kerning': face('font-kerning'),
  'kerning': { on: TEXT, lost: 'kerning is not read; letters are set at the font\'s own spacing' },
  'font-feature-settings': face('font-feature-settings'),
  'font-variation-settings': face('font-variation-settings'),
  'font-variant-ligatures': face('font-variant-ligatures'),
  'font-variant-numeric': face('font-variant-numeric'),
  'font-variant-east-asian': face('font-variant-east-asian'),
  'font-variant-alternates': face('font-variant-alternates'),
  'font-variant-position': face('font-variant-position'),
  'text-shadow': { on: TEXT, lost: 'text-shadow is not read; text casts no shadow' },
  'writing-mode': {
    on: TEXT, lost: 'writing-mode is not read; text is set in horizontal lines', unless: oneOf('horizontal-tb', 'lr', 'lr-tb', 'rl', 'rl-tb'),
  },
  'glyph-orientation-horizontal': {
    on: TEXT, lost: 'glyph-orientation-horizontal is not read; glyphs stand upright', unless: (v) => isZero(v.replace(/deg$/i, '')),
  },
  'glyph-orientation-vertical': VERTICAL, 'text-orientation': VERTICAL,
  'shape-rendering': HINT, 'text-rendering': HINT, 'color-rendering': HINT, 'color-profile': HINT,
  'color-interpolation-filters': { inert: 'says how a filter blends, and each use of a filter is reported' },
  'cursor': { inert: 'what a pointer looks like' }, 'pointer-events': { inert: 'what a pointer hits' },
  'line-height': { inert: 'sets the basis for percentage baseline shifts; line positions come from SVG coordinates' }, 'text-align': PLACED, 'text-align-last': PLACED, 'text-indent': PLACED, 'word-break': PLACED,
  'overflow-wrap': PLACED, 'word-wrap': PLACED, 'line-break': PLACED, 'hyphens': PLACED, 'widows': PLACED, 'orphans': PLACED,
} as const satisfies Readonly<Record<string, InheritedRule>>;

/** The properties that do not inherit and no element reads. `OWN` says what is lost of each, on each element. */
export const UNREAD_OWN = [
  'filter', 'mask', 'alignment-baseline', 'unicode-bidi', 'flood-color', 'flood-opacity', 'lighting-color', 'mask-type',
  'enable-background', 'solid-color', 'solid-opacity', 'clip', 'text-overflow', 'shape-inside', 'shape-subtract', 'shape-padding', 'shape-margin',
  'shape-image-threshold', 'inline-size',
] as const;

/** {@link UNREAD_OWN} that CSS alone can set: as an attribute each is another thing, such as a text's `rotate`, or nothing. */
export const UNREAD_CSS = [
  'mask-image', 'mix-blend-mode', 'isolation', 'backdrop-filter', 'background', 'background-color', 'background-image', 'rotate', 'scale',
  'translate', 'offset-path', 'text-decoration-style', 'text-decoration-color', 'text-decoration-thickness', 'will-change', 'user-select', 'touch-action',
] as const;

export type UnreadInherited = keyof typeof UNREAD_INHERITED;
export type UnreadOwn = (typeof UNREAD_OWN)[number] | (typeof UNREAD_CSS)[number];
