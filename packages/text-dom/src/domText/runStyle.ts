/**
 * A run's style as the overlay's DOM carries it: what an element and its
 * ancestors say, read into a `StyleState`, and a `StyledRun` built from one.
 */

import { isPaint, type Fill, type ScreenLength, type Stroke } from '@weasel-js/paint';
import { CSS_LENGTH_UNITS } from '@weasel-js/quantity';
import { getOwn } from '@weasel-js/registry';
import type { FontVariantCaps, StyledRun, TextTransform } from '@weasel-js/text';
import { isHtmlElement } from '../ownDocument';
import { isHangPiece } from '../overlayBox/overlayHang';
import { emphasisOf, SCRIPT_ATTR } from './runEmphasis';

/** Holds, as JSON, a run fill its span's CSS color cannot say: a gradient, a
 *  pattern, or `null` for no fill. */
export const FILL_ATTR = 'data-fill';

/** Holds, as JSON, a run's stroke, which the overlay does not draw. */
export const STROKE_ATTR = 'data-stroke';

/** Holds a run's glyph turn in degrees, which CSS has no per-glyph spelling for. */
export const ROTATE_ATTR = 'data-rotate';

/** A run's `{ px }` font size or letter spacing, whose CSS divides by the zoom. */
export const FONT_SIZE_PX_ATTR = 'data-font-size-px';
export const LETTER_SPACING_PX_ATTR = 'data-letter-spacing-px';
/** A world-unit `fontSize` and `letterSpacing` kept whole: Blink serializes an inline length to about six digits. */
export const FONT_SIZE_ATTR = 'data-font-size';
export const LETTER_SPACING_ATTR = 'data-letter-spacing';

/** Marks a run span's CSS family as the face its weight and style draw in, not a family the run names. */
export const FACE_ATTR = 'data-face';

/** A run's `fontScale` kept whole: beside an absolute `fontSize` it has no CSS, and its CSS is not read back. */
export const FONT_SCALE_ATTR = 'data-font-scale';

/** Significant digits a relative size read from CSS keeps, which drops the float noise of multiplying percentages. */
const SCALE_DIGITS = 12;

const settle = (n: number): number => Number(n.toPrecision(SCALE_DIGITS));

/** The `{ px }` length `attr` holds on `el`, if it holds one. */
function pxAttr(el: Element, attr: string): { px: number } | undefined {
  const px = parseFloat(el.getAttribute(attr) ?? '');
  return Number.isFinite(px) ? { px } : undefined;
}

/** The number `attr` holds on `el`, if it holds one. */
function numberAttr(el: Element, attr: string): number | undefined {
  const n = parseFloat(el.getAttribute(attr) ?? '');
  return Number.isFinite(n) ? n : undefined;
}

const scaledLength = (v: ScreenLength, factor: number): ScreenLength =>
  typeof v === 'number' ? settle(v * factor) : { px: settle(v.px * factor) };

const sameLength = (a: ScreenLength | undefined, b: ScreenLength | undefined): boolean =>
  a === b || (typeof a === 'object' && typeof b === 'object' && a.px === b.px);

export interface StyleState {
  bold: boolean;
  /** Absent inherits the node's style; `false` is upright under an italic node. */
  italic?: boolean;
  underline: boolean;
  strikethrough: boolean;
  overline: boolean;
  fontWeight?: number;
  fontSize?: ScreenLength;
  fontFamily?: string;
  color?: string;
  /** `FILL_ATTR`'s value, which wins over `color`. */
  fillJson?: string;
  /** `STROKE_ATTR`'s value. */
  strokeJson?: string;
  rotate?: number;
  letterSpacing?: ScreenLength;
  script?: 'super' | 'sub';
  baselineShift?: number;
  fontScale?: number;
  textTransform?: TextTransform;
  fontVariantCaps?: FontVariantCaps;
  lang?: string;
}

const TRANSFORMS: ReadonlySet<string> = new Set(['none', 'uppercase', 'lowercase', 'capitalize']);

export const EMPTY_STYLE: StyleState = {
  bold: false,
  italic: undefined,
  underline: false,
  strikethrough: false,
  overline: false,
};

function lengthUnit(raw: string): string {
  return /[a-z%]+$/i.exec(raw.trim())?.[0].toLowerCase() ?? '';
}

function pxPerUnit(unit: string): number | undefined {
  return unit === '' ? 1 : getOwn(CSS_LENGTH_UNITS as Readonly<Record<string, number>>, unit);
}

function parseLetterSpacing(raw: string): number | undefined {
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return undefined;
  const unit = lengthUnit(raw);
  const px = pxPerUnit(unit);
  if (px !== undefined) return n * px;
  console.warn(
    `weasel domRuns: letter-spacing "${raw}" uses unit "${unit}", which is not converted; treated as ${n} world units`,
  );
  return n;
}

const inherits = (value: string): boolean =>
  value === '' || value === 'inherit' || value === 'unset' || value === 'revert' || value === 'revert-layer';

/** A small-caps piece is presentation `runsToDom` split a run into, not styling. */
export const isSmallCapsPiece = (el: Element): boolean => el.hasAttribute('data-small-caps');

/** Caps the shorthand can name that a run cannot hold. */
const OTHER_CAPS: ReadonlySet<string> = new Set([
  'all-small-caps', 'petite-caps', 'all-petite-caps', 'unicase', 'titling-caps', 'inherit', 'unset', 'revert', 'revert-layer',
]);

/** The element's own caps, from the caps longhand or else the `font-variant`
 *  shorthand, which sets caps it does not name back to normal. */
export function cssFontVariant(el: HTMLElement): FontVariantCaps | undefined {
  const caps = el.style.getPropertyValue('font-variant-caps').trim();
  const tokens = (caps || el.style.fontVariant).trim().split(/\s+/).filter((t) => t !== '');
  if (tokens.length === 0 || tokens.some((t) => OTHER_CAPS.has(t))) return undefined;
  return tokens.includes('small-caps') ? 'small-caps' : 'normal';
}

const paintsOrNone = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && ((v as Fill).paint === undefined || isPaint((v as Fill).paint));

/** Whether `v` reads as a run's fill: `null`, or an object whose paint, if any, is one. */
const isRunFill = (v: unknown): boolean => v === null || paintsOrNone(v);

/** `el`'s `name` attribute where it holds JSON `fits` takes. Pasted markup can carry
 *  anything there, and `toRun` parses it. */
function jsonAttr(el: Element, name: string, fits: (v: unknown) => boolean): string | undefined {
  const raw = el.getAttribute(name);
  if (raw == null) return undefined;
  try {
    return fits(JSON.parse(raw)) ? raw : undefined;
  } catch {
    return undefined;
  }
}

/** `el`'s own `prop`, `initial` read as the value it stands for. */
function ownValue(
  el: HTMLElement, initial: string,
  prop: 'textTransform' | 'letterSpacing',
): string {
  const value = el.style[prop];
  return value === 'initial' ? initial : value;
}

/** The element's own text transform, where it names one a run can hold. */
export function cssTextTransform(el: HTMLElement): TextTransform | undefined {
  const value = ownValue(el, 'none', 'textTransform');
  return TRANSFORMS.has(value) ? (value as TextTransform) : undefined;
}

/** `el`'s own size and baseline shift, over `next`. */
function readSizeAndShift(el: HTMLElement, next: StyleState): void {
  // A percentage or an `em` scales the size it is inside: an absolute one, or else `fontScale`. Any other unit is an
  // absolute size.
  const pxSize = pxAttr(el, FONT_SIZE_PX_ATTR) ?? numberAttr(el, FONT_SIZE_ATTR);
  if (pxSize !== undefined) {
    next.fontSize = pxSize;
  } else if (el.style.fontSize && !el.hasAttribute(SCRIPT_ATTR)) {
    const css = el.style.fontSize.trim();
    const size = css === 'initial' ? 16 : parseFloat(css);
    const factor = css.endsWith('%') ? size / 100 : /\dem$/.test(css) ? size : undefined;
    if (Number.isFinite(size)) {
      if (factor === undefined) {
        next.fontSize = size * (pxPerUnit(lengthUnit(css)) ?? 1);
        next.fontScale = undefined;
      }
      else if (next.fontSize !== undefined) next.fontSize = scaledLength(next.fontSize, factor);
      else next.fontScale = settle((next.fontScale ?? 1) * factor);
    }
  }
  const heldScale = parseFloat(el.getAttribute(FONT_SCALE_ATTR) ?? '');
  if (Number.isFinite(heldScale)) next.fontScale = heldScale;
  const rawShift = el.getAttribute('data-baseline-shift');
  if (rawShift != null) {
    const shift = parseFloat(rawShift);
    if (Number.isFinite(shift)) next.baselineShift = shift;
  }
}

/** `el`'s own fill, stroke, turn, and letter spacing, over `next`. */
function readPaintAndSpacing(el: HTMLElement, next: StyleState): void {
  const strokeJson = jsonAttr(el, STROKE_ATTR, paintsOrNone);
  if (strokeJson !== undefined) next.strokeJson = strokeJson;
  const rotate = parseFloat(el.getAttribute(ROTATE_ATTR) ?? '');
  if (Number.isFinite(rotate)) next.rotate = rotate;
  const fillJson = jsonAttr(el, FILL_ATTR, isRunFill);
  if (fillJson !== undefined) {
    next.fillJson = fillJson;
    next.color = undefined;
  } else {
    const color = el.style.color;
    const keyword = color.toLowerCase();
    if (!inherits(keyword) && keyword !== 'currentcolor') {
      next.color = keyword === 'initial' ? 'black' : color;
      next.fillJson = undefined;
    }
  }
  const ls = ownValue(el, 'normal', 'letterSpacing');
  const pxSpacing = pxAttr(el, LETTER_SPACING_PX_ATTR) ?? numberAttr(el, LETTER_SPACING_ATTR);
  if (pxSpacing !== undefined) {
    next.letterSpacing = pxSpacing;
  } else if (ls === 'normal') {
    next.letterSpacing = 0;
  } else if (!inherits(ls)) {
    const px = parseLetterSpacing(ls);
    if (px != null) next.letterSpacing = px;
  }
}

export function styleStateFromElement(el: Element, parent: StyleState): StyleState {
  if (isSmallCapsPiece(el) || isHangPiece(el)) return parent;
  const next: StyleState = { ...parent, ...emphasisOf(el, parent) };
  if (!isHtmlElement(el)) return next;
  readSizeAndShift(el, next);
  const tt = cssTextTransform(el);
  if (tt) next.textTransform = tt;
  const fv = cssFontVariant(el);
  if (fv) next.fontVariantCaps = fv;
  if (el.hasAttribute('lang')) next.lang = el.lang;
  // The attribute holds the run's family; the CSS holds the face it maps to.
  const runFamily = el.getAttribute('data-font-family');
  if (runFamily !== null) next.fontFamily = runFamily;
  else if (!inherits(el.style.fontFamily.toLowerCase()) && !el.hasAttribute(FACE_ATTR)) {
    next.fontFamily = el.style.fontFamily.toLowerCase() === 'initial' ? 'serif' : el.style.fontFamily;
  }
  readPaintAndSpacing(el, next);
  return next;
}

export function styleEquals(a: StyleState, b: StyleState): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strikethrough === b.strikethrough &&
    a.overline === b.overline &&
    a.fontWeight === b.fontWeight &&
    sameLength(a.fontSize, b.fontSize) &&
    a.fontFamily === b.fontFamily &&
    a.color === b.color &&
    a.fillJson === b.fillJson &&
    a.strokeJson === b.strokeJson &&
    a.rotate === b.rotate &&
    sameLength(a.letterSpacing, b.letterSpacing) &&
    a.script === b.script &&
    a.baselineShift === b.baselineShift &&
    a.fontScale === b.fontScale &&
    a.textTransform === b.textTransform &&
    a.fontVariantCaps === b.fontVariantCaps &&
    a.lang === b.lang
  );
}

export function toRun(text: string, style: StyleState): StyledRun {
  const run: StyledRun = { text };
  if (style.bold) run.bold = true;
  if (style.italic != null) run.italic = style.italic;
  if (style.fontWeight != null) run.fontWeight = style.fontWeight;
  if (style.fontSize != null) run.fontSize = style.fontSize;
  if (style.fontFamily != null) run.fontFamily = style.fontFamily;
  if (style.fillJson !== undefined) run.fill = JSON.parse(style.fillJson) as Fill | null;
  else if (style.color != null) run.fill = { paint: { kind: 'solid', color: style.color } };
  if (style.strokeJson !== undefined) run.stroke = JSON.parse(style.strokeJson) as Stroke;
  if (style.rotate != null) run.rotate = style.rotate;
  // `letterSpacing: 0` is a meaningful override (it cancels node-level
  // tracking for this run), so test for presence, not truthiness.
  if (style.letterSpacing != null) run.letterSpacing = style.letterSpacing;
  // Run-level flags are additive over the node style — a run cannot un-set
  // one — so an undecorated run gets an absent key, never `false`.
  if (style.underline) run.underline = true;
  if (style.strikethrough) run.strikethrough = true;
  if (style.overline) run.overline = true;
  if (style.script != null) run.script = style.script;
  // Both are meaningful at values that test falsy — a 0 shift cancels an
  // inherited script's rise — so test for presence, as `letterSpacing` does.
  if (style.baselineShift != null) run.baselineShift = style.baselineShift;
  if (style.fontScale != null) run.fontScale = style.fontScale;
  if (style.textTransform != null) run.textTransform = style.textTransform;
  if (style.fontVariantCaps != null) run.fontVariantCaps = style.fontVariantCaps;
  if (style.lang !== undefined) run.lang = style.lang;
  return run;
}

