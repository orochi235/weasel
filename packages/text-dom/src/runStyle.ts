/**
 * A run's style as the overlay's DOM carries it: what an element and its
 * ancestors say, read into a `StyleState`, and a `StyledRun` built from one.
 */

import { isPaint, type Fill, type ScreenLength, type Stroke } from '@weasel-js/paint';
import { scriptMetricsFor, type resolveRunFace, type FontVariantCaps, type StyledRun, type TextTransform } from '@weasel-js/text';
import { isHtmlElement } from './ownDocument';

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

/** A run's `bold` beside its own `fontWeight`, which wins the CSS `font-weight` but must not lose the flag. */
export const BOLD_ATTR = 'data-bold';

/** A run's `script`, whose CSS is its preset's size and rise rather than a `vertical-align` keyword. */
export const SCRIPT_ATTR = 'data-script';

/**
 * A run's script and baseline shift as the canvas sets them: a script at its face's preset size, unless the run sizes
 * itself, and the rise, the shift or else the preset's, as a fraction of the inherited size. Beside an absolute
 * `fontSize` the rise has no CSS, so a script's keyword stands in.
 */
export function writeRise(span: HTMLElement, run: StyledRun, face: ReturnType<typeof resolveRunFace>): void {
  const { script } = run;
  const preset = script == null ? undefined : scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[script];
  if (script != null) span.setAttribute(SCRIPT_ATTR, script);
  if (preset && run.fontSize == null && run.fontScale == null) span.style.fontSize = `${preset.size}em`;
  const shift = run.baselineShift ?? preset?.shift;
  if (shift === undefined) return;
  const scale = run.fontSize != null ? undefined : run.fontScale ?? preset?.size ?? 1;
  if (scale !== undefined && scale > 0) span.style.verticalAlign = `${shift / scale}em`;
  else if (script != null) span.style.verticalAlign = script;
}

/** A run's `fontScale` kept whole: beside an absolute `fontSize` it has no CSS, and a percentage keeps fewer digits. */
export const FONT_SCALE_ATTR = 'data-font-scale';

/** Significant digits a run's `fontScale` keeps through its CSS percentage, which drops the float noise of
 *  scaling by 100 (`0.07 * 100` is `7.000000000000001`). */
const SCALE_DIGITS = 12;

const settle = (n: number): number => Number(n.toPrecision(SCALE_DIGITS));

/** A run's `fontScale` as the CSS `font-size` percentage the overlay writes. */
export const fontScalePercent = (scale: number): string => `${settle(scale * 100)}%`;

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

export const TRANSFORMS: ReadonlySet<string> = new Set(['none', 'uppercase', 'lowercase', 'capitalize']);

export const EMPTY_STYLE: StyleState = {
  bold: false,
  italic: undefined,
  underline: false,
  strikethrough: false,
  overline: false,
};

/**
 * Parse a CSS `letter-spacing` value into world units. Pasted markup can carry
 * a unit other than `px`; it is read as its bare number and flagged, since
 * `0.1em` becomes `0.1` world units, off by a factor of the font size.
 */
function parseLetterSpacing(raw: string): number | undefined {
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return undefined;
  const unit = /^-?[\d.]+([a-z%]+)$/i.exec(raw.trim())?.[1]?.toLowerCase();
  if (unit && unit !== 'px') {
    console.warn(
      `weasel domRuns: letter-spacing "${raw}" uses unit "${unit}", which is not converted; treated as ${n} world units`,
    );
  }
  return n;
}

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

/** Elements a browser draws in italics by default. */
const ITALIC_TAGS: ReadonlySet<string> = new Set(['ADDRESS', 'CITE', 'DFN', 'EM', 'I', 'VAR']);

/** The emphasis `el`'s tag gives it, over `next`. */
function readTag(tag: string, next: StyleState): void {
  if (tag === 'B' || tag === 'STRONG') {
    next.bold = true;
    next.fontWeight = undefined;
  }
  if (ITALIC_TAGS.has(tag)) next.italic = true;
  if (tag === 'SUP') next.script = 'super';
  if (tag === 'SUB') next.script = 'sub';
}

/** The weight `bolder` or `lighter` gives under `base`, as CSS Fonts sets it. */
function relativeWeight(keyword: 'bolder' | 'lighter', base: number): number {
  if (keyword === 'bolder') return base < 350 ? 400 : base < 550 ? 700 : Math.max(base, 900);
  return base < 100 ? base : base < 550 ? 100 : base < 750 ? 400 : 700;
}

/** `el`'s own weight, over `next`. */
function readWeight(el: HTMLElement, next: StyleState): void {
  // 700 and 400 are the bold flag on and off, which is what pasted markup
  // means by them. A run's own weight is written with an attribute beside
  // the CSS, so a stored 400 or 700 comes back as the weight it was.
  const fw = el.style.fontWeight;
  if ((fw === 'bolder' || fw === 'lighter') && !el.hasAttribute('data-font-weight')) {
    const weight = relativeWeight(fw, next.fontWeight ?? (next.bold ? 700 : 400));
    next.bold = weight === 700;
    next.fontWeight = weight === 700 || weight === 400 ? undefined : weight;
    return;
  }
  const ownWeight = Number(el.getAttribute('data-font-weight') ?? fw);
  if (el.hasAttribute('data-font-weight') || !['', '700', 'bold', '400', 'normal'].includes(fw)) {
    if (Number.isFinite(ownWeight) && ownWeight > 0) {
      next.fontWeight = ownWeight;
      next.bold = el.hasAttribute(BOLD_ATTR);
    }
  } else if (fw !== '') {
    next.bold = fw === '700' || fw === 'bold';
    next.fontWeight = undefined;
  }
}

/** The keywords a `text-decoration` declaration names its lines with, `none` among them. */
const LINE_KEYWORDS: ReadonlySet<string> = new Set(['none', 'underline', 'overline', 'line-through', 'blink']);

const STRIKE_TAGS: ReadonlySet<string> = new Set(['DEL', 'S', 'STRIKE']);

/** `el`'s own text decoration, over `next`. */
function readDecoration(el: HTMLElement, next: StyleState): void {
  // `text-decoration` does not inherit, it *propagates*, and a descendant
  // cannot cancel what an ancestor drew — so OR the flags in rather than
  // overwriting. An element's own declaration replaces only its tag's default.
  //
  // A declaration block carrying only the longhand serializes the shorthand
  // as `''`, so fall back to `text-decoration-line`.
  const td = el.style.textDecoration || el.style.textDecorationLine;
  const declared = td.split(/\s+/).some((t) => LINE_KEYWORDS.has(t));
  // `runsToDom` never emits these tags, but a browser contenteditable can: Cmd+U
  // runs the native `underline` command, which produces `<u>` in Chrome.
  const tag = el.tagName;
  next.underline ||= declared ? td.includes('underline') : tag === 'U';
  next.strikethrough ||= declared ? td.includes('line-through') : STRIKE_TAGS.has(tag);
  next.overline ||= declared && td.includes('overline');
}

/** `el`'s own size and script, over `next`; `inherited` is the script of the element it is in. */
function readSizeAndScript(el: HTMLElement, next: StyleState, inherited: StyleState['script']): void {
  // A percentage or an `em` scales the size it is inside: an absolute one, or else `fontScale`. Any other unit is an
  // absolute size.
  const pxSize = pxAttr(el, FONT_SIZE_PX_ATTR) ?? numberAttr(el, FONT_SIZE_ATTR);
  if (pxSize !== undefined) {
    next.fontSize = pxSize;
  } else if (el.style.fontSize && !el.hasAttribute(SCRIPT_ATTR)) {
    const css = el.style.fontSize.trim();
    const size = parseFloat(css);
    const factor = css.endsWith('%') ? size / 100 : /\dem$/.test(css) ? size : undefined;
    if (Number.isFinite(size)) {
      if (factor === undefined) next.fontSize = size;
      else if (next.fontSize !== undefined) next.fontSize = scaledLength(next.fontSize, factor);
      else next.fontScale = settle((next.fontScale ?? 1) * factor);
    }
  }
  const heldScale = parseFloat(el.getAttribute(FONT_SCALE_ATTR) ?? '');
  if (Number.isFinite(heldScale)) next.fontScale = heldScale;
  const va = el.style.verticalAlign;
  if (va === 'super' || va === 'sub') next.script = va === 'super' ? 'super' : 'sub';
  // The baseline here is the raised or lowered one of the element it is in: it undoes only this element's own tag.
  if (va === 'baseline') next.script = inherited;
  const held = el.getAttribute(SCRIPT_ATTR);
  if (held === 'super' || held === 'sub') next.script = held;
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
  } else if (el.style.color) {
    next.color = el.style.color;
    next.fillJson = undefined;
  }
  const ls = el.style.letterSpacing;
  const pxSpacing = pxAttr(el, LETTER_SPACING_PX_ATTR) ?? numberAttr(el, LETTER_SPACING_ATTR);
  if (pxSpacing !== undefined) {
    next.letterSpacing = pxSpacing;
  } else if (ls === 'normal') {
    next.letterSpacing = undefined;
  } else if (ls) {
    const px = parseLetterSpacing(ls);
    if (px != null) next.letterSpacing = px;
  }
}

export function styleStateFromElement(el: Element, parent: StyleState): StyleState {
  if (isSmallCapsPiece(el)) return parent;
  const next: StyleState = { ...parent };
  readTag(el.tagName, next);
  if (!isHtmlElement(el)) return next;
  readWeight(el, next);
  const fs = el.style.fontStyle;
  // Oblique is a slant too, and italic is the run model's one spelling of it.
  if (fs === 'italic' || fs.startsWith('oblique')) next.italic = true;
  if (fs === 'normal') next.italic = false;
  readDecoration(el, next);
  readSizeAndScript(el, next, parent.script);
  const tt = el.style.textTransform;
  if (TRANSFORMS.has(tt)) next.textTransform = tt as TextTransform;
  const fv = cssFontVariant(el);
  if (fv) next.fontVariantCaps = fv;
  // Empty states the language is unknown, which the run model reads as none.
  if (el.hasAttribute('lang')) next.lang = el.lang || undefined;
  // The attribute holds the run's family; the CSS holds the face it maps to.
  const runFamily = el.getAttribute('data-font-family');
  if (runFamily !== null) next.fontFamily = runFamily;
  else if (el.style.fontFamily) next.fontFamily = el.style.fontFamily;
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
  if (style.lang) run.lang = style.lang;
  return run;
}

