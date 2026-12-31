/**
 * Typography for `TextPose` and friends. Defaults live in
 * `DEFAULT_TEXT_STYLE` and are applied at render/measure time, never written
 * back to the pose.
 *
 * Paint does not live here. A text node carries its fill and stroke in
 * `data.fill` / `data.stroke`, the slots every other node kind uses.
 */

import type { Paint, ScreenLength, Stroke, Fill } from '@weasel-js/paint';
import { isSolidPaint, resolveFill, resolveScreenLength, type PaintedFill } from '@weasel-js/paint';
import { cssFamilyName } from '@weasel-js/font';
import type { TextTransform } from './runs/textTransform';
import type { FontVariantCaps } from './runs/smallCaps';
import { DEFAULT_TAB_SIZE } from './layout/fitting/tabStops';
import { numericWeight } from './runs/resolveRuns';

/**
 * Horizontal alignment. `start` / `end` resolve against the reading direction;
 * `left` / `right` are absolute. `justify` spreads every wrapped line across
 * the box by widening its word gaps, and sets a paragraph's last line at the
 * start edge. The same values as CSS `text-align`, with the same meanings.
 */
export type TextAlign = 'left' | 'center' | 'right' | 'start' | 'end' | 'justify';

/** Reading direction, which is what gives `start` / `end` their meaning. */
export type TextDirection = 'ltr' | 'rtl';

/**
 * Collapse a possibly reading-order-relative alignment to an absolute edge.
 * `justify` collapses to the start edge, which is where it sets every line it
 * does not spread; whether to spread is carried separately, as
 * `LayoutRunsOptions.justify`.
 */
export function resolveAlign(
  align: TextAlign,
  direction: TextDirection,
): 'left' | 'center' | 'right' {
  if (align === 'start' || align === 'justify') return direction === 'rtl' ? 'right' : 'left';
  if (align === 'end') return direction === 'rtl' ? 'left' : 'right';
  return align;
}

/** User-facing text style. All fields optional; defaults applied at render time via `resolveTextStyle`. */
export interface TextStyle {
  /**
   * World units, or `{ px }` for screen pixels — resolved against the view
   * scale passed to {@link resolveTextStyle}, so a label pinned this way
   * stays the same size on screen as the view zooms. Default 16.
   */
  fontSize?: ScreenLength;
  /** Default `'sans-serif'`. */
  fontFamily?: string;
  /** Default 400. */
  fontWeight?: number | string;
  /** Default `'normal'`. */
  fontStyle?: 'normal' | 'italic';
  /** Default `'left'`. Pass `'start'` to align by reading order instead. */
  align?: TextAlign;
  /**
   * Reading direction: the base direction of bidi reordering, and what
   * `align: 'start' | 'end'` resolve against. Default `'auto'`, each
   * paragraph's own first strong character.
   */
  direction?: TextDirection | 'auto';
  /** Multiplier applied to `fontSize`. Default 1.2. */
  lineHeight?: number;
  /** Distance between tab stops, in spaces, as CSS `tab-size`. Default 8. */
  tabSize?: number;
  /**
   * Break lines where they would pass the box width, at the break
   * opportunities of Unicode's line breaking algorithm (UAX #14) — between
   * words, after a hyphen, between CJK characters. Default
   * `false`: a line runs as long as its text, and the box width only resolves
   * `align`. A word longer than the box is never broken.
   */
  wrap?: boolean;
  /**
   * Caret color used by the edit overlay. Defaults to the node's fill when
   * that fill is solid; falls back to `#000` for non-solid paints.
   */
  caretColor?: string;
  /**
   * Selection background color used by the edit overlay's `::selection`
   * pseudo-element. Defaults to a 25%-opacity tint of `caretColor` via CSS
   * `color-mix`. Pass `'none'` to fall back to the browser-native highlight.
   */
  selectionBackground?: string;
  /** Selection text color paired with `selectionBackground`. Default: inherits text color. */
  selectionColor?: string;
  /** Extra advance added after each grapheme cluster, never between a letter
   *  and a mark set on it. World units, or `{ px }` for screen pixels, like
   *  {@link TextStyle.fontSize}. Default 0. */
  letterSpacing?: ScreenLength;
  /** Default `false`. */
  underline?: boolean;
  /** Default `false`. */
  strikethrough?: boolean;
  /** Default `false`. */
  overline?: boolean;
  /** CSS `text-transform` for display; the text itself is not rewritten.
   *  Default `'none'`. */
  textTransform?: TextTransform;
  /** `'small-caps'` draws lowercase as smaller capitals; the text itself is
   *  not rewritten. Default `'normal'`. */
  fontVariantCaps?: FontVariantCaps;
  /**
   * Set the node's text as a superscript or subscript — the default every run
   * inherits. The lines keep the height and baseline the unscripted text would
   * have had. Absent is ordinary text.
   */
  script?: 'super' | 'sub';
  /**
   * The text's language, as a BCP 47 tag (`'sr'`, `'ur-PK'`), which every run
   * inherits: a shaper draws the face's forms for it. Absent draws the face's
   * default forms.
   */
  lang?: string;
}

/** `TextStyle` with all fields filled in from defaults — what the renderer actually consumes. */
export interface ResolvedTextStyle {
  fontSize: number;
  fontFamily: string;
  fontWeight: number | string;
  fontStyle: 'normal' | 'italic';
  /** Still relative if the author wrote it that way — `direction` resolves it. */
  align: TextAlign;
  direction: TextDirection | 'auto';
  lineHeight: number;
  tabSize: number;
  wrap: boolean;
  /** `null` is no fill: outline-only text, painted by its stroke alone. */
  fill: PaintedFill | null;
  caretColor: string;
  selectionBackground: string | null;
  selectionColor: string | null;
  letterSpacing: number;
  underline: boolean;
  strikethrough: boolean;
  overline: boolean;
  textTransform: TextTransform;
  fontVariantCaps: FontVariantCaps;
  /** Absent is ordinary text. */
  script?: 'super' | 'sub';
  /** Absent is no language: the face's default forms. */
  lang?: string;
  /** Absent means no outline — unlike the other fields, this one has no
   *  default to fall back to. See {@link TextPaint.stroke}. */
  stroke?: Stroke;
}

const DEFAULT_FILL: Paint = { kind: 'solid', color: '#000' };

/** The black a text node is made with. A node read with no fill paints no
 *  glyphs, so whatever creates one writes this rather than leaving it out. */
export const DEFAULT_TEXT_FILL: PaintedFill = { paint: DEFAULT_FILL };

function paintColor(p: Paint | null): string {
  return isSolidPaint(p) ? p.color : '#000';
}

/** The last color {@link defaultSelectionBackground} mixed and its mix: text
 *  restyled every frame mostly asks for the same one. */
let mixedColor = '';
let mixed = '';

function defaultSelectionBackground(textColor: string): string {
  if (textColor !== mixedColor) {
    mixed = `color-mix(in srgb, ${textColor} 25%, transparent)`;
    mixedColor = textColor;
  }
  return mixed;
}

/** Default resolved style used when a `TextPose` omits `style`. Frozen: it is
 *  shared, so resolve into a copy of it (`{ ...DEFAULT_TEXT_STYLE }`). */
export const DEFAULT_TEXT_STYLE: Readonly<ResolvedTextStyle> = Object.freeze({
  fontSize: 16,
  fontFamily: 'sans-serif',
  fontWeight: 400,
  fontStyle: 'normal',
  align: 'left',
  direction: 'auto',
  lineHeight: 1.2,
  tabSize: DEFAULT_TAB_SIZE,
  wrap: false,
  fill: null,
  caretColor: paintColor(DEFAULT_FILL),
  selectionBackground: defaultSelectionBackground(paintColor(DEFAULT_FILL)),
  selectionColor: null,
  letterSpacing: 0,
  underline: false,
  strikethrough: false,
  overline: false,
  textTransform: 'none',
  fontVariantCaps: 'normal',
} satisfies ResolvedTextStyle);

/** The paint a text node hands its glyphs — `data.fill` and `data.stroke`. Runs inherit these when they name none of their own. */
export interface TextPaint {
  /** Read by `resolveFill`: absent and `null` are no fill. Unfilled text
   *  paints through its stroke and nothing else. */
  fill?: Fill | null;
  /**
   * Outline painted over the glyph fill. Absent means no outline.
   *
   * Only glyphs drawn from outlines are stroked. A stroked glyph is drawn
   * from its face's outlines whatever its size, below
   * `textOutlineMinScreenSize` too, so it is stroked wherever its face has
   * outlines (`registerFontOutlines`); a glyph in a face without them is a
   * sampled distance field with no geometry to stroke, and it renders
   * unstroked. Use a number for a world-unit width or `{ px: 2 }` for a
   * screen-pixel width. Width is independent of `fontSize`, though
   * `fit: 'shrink'` scales the stroke width and dashes with the text. Text
   * ignores the stroke's trim and markers.
   */
  stroke?: Stroke | null;
}

/**
 * Fill in a partial `TextStyle` with defaults from `DEFAULT_TEXT_STYLE`,
 * taking the glyph paint from the node rather than from the style.
 *
 * `scale` is the view scale any `{ px }` size resolves against — the same
 * mean-of-the-axes factor `resolveScreenLength` takes.
 *
 * Copy the returned style before editing it. With no style and no paint it
 * shares the frozen {@link DEFAULT_TEXT_STYLE}.
 */
export function resolveTextStyle(
  style?: TextStyle,
  paint?: TextPaint,
  scale = 1,
): Readonly<ResolvedTextStyle> {
  if (!style && resolveFill(paint?.fill) === null && (paint?.stroke ?? undefined) === undefined) {
    return DEFAULT_TEXT_STYLE;
  }
  return resolveTextStyleInto({ ...DEFAULT_TEXT_STYLE }, style, paint, scale);
}

/**
 * {@link resolveTextStyle}, written into `out` and returned. A field `out`
 * holds that this resolution leaves out — `script`, `lang`, `stroke` — is set
 * to `undefined`, so one object can take resolution after resolution.
 *
 * Throws a `TypeError` for a frozen `out`, such as {@link DEFAULT_TEXT_STYLE}
 * or what `resolveTextStyle` returned for no style: writing into the shared
 * defaults would restyle every node that omits its style.
 */
export function resolveTextStyleInto(
  out: ResolvedTextStyle,
  style?: TextStyle,
  paint?: TextPaint,
  scale = 1,
): ResolvedTextStyle {
  if (Object.isFrozen(out)) {
    throw new TypeError('resolveTextStyleInto: `out` is frozen, as DEFAULT_TEXT_STYLE is; resolve into a copy of it.');
  }
  const s = style ?? NO_STYLE;
  const fill = resolveFill(paint?.fill);
  const stroke = paint?.stroke ?? undefined;
  const caretColor = s.caretColor ?? paintColor((fill?.paint ?? null));
  let selectionBackground: string | null;
  if (s.selectionBackground === 'none') {
    selectionBackground = null;
  } else if (s.selectionBackground != null) {
    selectionBackground = s.selectionBackground;
  } else {
    selectionBackground = defaultSelectionBackground(caretColor);
  }
  out.fontSize = resolveScreenLength(s.fontSize ?? DEFAULT_TEXT_STYLE.fontSize, scale);
  out.fontFamily = s.fontFamily ?? DEFAULT_TEXT_STYLE.fontFamily;
  out.fontWeight = s.fontWeight ?? DEFAULT_TEXT_STYLE.fontWeight;
  out.fontStyle = s.fontStyle ?? DEFAULT_TEXT_STYLE.fontStyle;
  out.align = s.align ?? DEFAULT_TEXT_STYLE.align;
  out.direction = s.direction ?? DEFAULT_TEXT_STYLE.direction;
  out.lineHeight = s.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  out.tabSize = s.tabSize ?? DEFAULT_TEXT_STYLE.tabSize;
  out.wrap = s.wrap ?? DEFAULT_TEXT_STYLE.wrap;
  out.fill = fill;
  out.caretColor = caretColor;
  out.selectionBackground = selectionBackground;
  out.selectionColor = s.selectionColor ?? null;
  out.letterSpacing = resolveScreenLength(s.letterSpacing ?? DEFAULT_TEXT_STYLE.letterSpacing, scale);
  out.underline = s.underline ?? DEFAULT_TEXT_STYLE.underline;
  out.strikethrough = s.strikethrough ?? DEFAULT_TEXT_STYLE.strikethrough;
  out.overline = s.overline ?? DEFAULT_TEXT_STYLE.overline;
  out.textTransform = s.textTransform ?? DEFAULT_TEXT_STYLE.textTransform;
  out.fontVariantCaps = s.fontVariantCaps ?? DEFAULT_TEXT_STYLE.fontVariantCaps;
  // Absent stays absent on a fresh object, and is cleared on a reused one.
  if (s.script !== undefined || out.script !== undefined) out.script = s.script;
  const lang = s.lang || undefined;
  if (lang !== undefined || out.lang !== undefined) out.lang = lang;
  if (stroke !== undefined || out.stroke !== undefined) out.stroke = stroke;
  return out;
}

const NO_STYLE: TextStyle = Object.freeze({});

/** Build a CSS `font` shorthand suitable for `ctx.font`, its weight the number layout resolves it to, so a
 *  relative keyword (`'bolder'`) names the face the canvas draws whatever the element's parent weighs. */
export function fontString(s: Pick<ResolvedTextStyle, 'fontStyle' | 'fontWeight' | 'fontSize' | 'fontFamily'>): string {
  return `${s.fontStyle} ${numericWeight(s.fontWeight)} ${s.fontSize}px ${cssFamilyName(s.fontFamily)}`;
}
