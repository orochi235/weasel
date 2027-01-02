import { cssFamilyName } from '@weasel-js/font/metrics';
import { isFullEm, isHardLineBreak } from '@weasel-js/text/line-break';
import type { MeasureRowText, RowTextStyle } from './body';

/** What a row is worth when nothing measures its text, so a body laid out
 *  headlessly is not zero-height. */
export const FALLBACK_LINE = 16;

/** The line height a row's scene text is set at: the text style's default, which a row leaves. */
const TEXT_LINE_HEIGHT = 1.2;

/** Advance width per character, in font sizes, where nothing measures text; a wide East Asian character or emoji (`isFullEm`) takes 1. */
export const GLYPH = 0.6;

/** `text`'s width where nothing measures it: {@link GLYPH} font sizes a code point, a whole one for one set
 *  a full em wide (`isFullEm`), and its tracking. `style.fontSize` unset counts as {@link FALLBACK_LINE}. */
export function estimatedWidth(text: string, style: RowTextStyle | undefined): number {
  const size = style?.fontSize ?? FALLBACK_LINE;
  let narrow = 0;
  let wide = 0;
  for (const char of text) {
    if (isFullEm(char.codePointAt(0)!)) wide++;
    else narrow++;
  }
  return narrow * size * GLYPH + wide * size + trackingWidth(text, style);
}

/** The line box of one line of text where nothing measures it, as {@link filledMeasure} estimates it. `style.fontSize`
 *  unset counts as {@link FALLBACK_LINE}. */
export function estimatedLineHeight(style: RowTextStyle | undefined): number {
  return Math.ceil((style?.fontSize ?? FALLBACK_LINE) * TEXT_LINE_HEIGHT);
}

/** Measure a text block with the same callback used for each line. */
export function measureRowText(text: string, style: RowTextStyle, measure: MeasureRowText): ReturnType<MeasureRowText> {
  const [first, ...rest] = textLines(text);
  const initial = measure(first!, style);
  if (rest.length === 0) return initial;
  let { width, height } = initial;
  for (const line of rest) {
    const size = measure(line, style);
    width = Math.max(width, size.width);
    height += size.height;
  }
  return {
    width, height,
    ...(initial.capCenter === undefined ? {} : { capCenter: initial.capCenter + (height - initial.height) / 2 }),
  };
}

function textLines(text: string): string[] {
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!isHardLineBreak(text.charCodeAt(i))) continue;
    lines.push(text.slice(start, i));
    if (text[i] === '\r' && text[i + 1] === '\n') i++;
    start = i + 1;
  }
  lines.push(text.slice(start));
  return lines;
}

/** The advance `style.tracking` adds to `text`: one em-fraction after every
 *  character, the last included, as the text renderer spaces it. */
export function trackingWidth(text: string, style: RowTextStyle | undefined): number {
  const tracking = style?.tracking ?? 0;
  return tracking === 0 ? 0 : tracking * (style?.fontSize ?? FALLBACK_LINE) * Array.from(text).length;
}

/** The numeric weight `style` names: its `weight`, else 700 when bold. */
export const weightOf = (style: RowTextStyle | undefined): number | undefined =>
  style?.weight ?? (style?.bold === true ? 700 : undefined);

/** A face's vertical metrics, in ems: baseline to the top and to the bottom of its line box, and its cap height. */
export interface CapMetrics { ascent: number; descent: number; capHeight: number }

/**
 * How far below the top of a `size` text line box the midpoint between the baseline and the cap
 * height falls. The baseline is placed as the text renderer places it: the ascent plus half the
 * leading the line height leaves around ascent and descent.
 */
export function capCenterFrom(m: CapMetrics, size: number): number {
  const baseline = (size * TEXT_LINE_HEIGHT - (m.ascent + m.descent) * size) / 2 + m.ascent * size;
  return baseline - (m.capHeight * size) / 2;
}

/** Adapts the kit's `measureText` for a caller holding a 2D context. Pass the
 *  same context the renderer measures with, or the floor will not match what
 *  is painted. Where the context reports font and glyph bounds, it also
 *  reports `capCenter`, from a capital H. */
export function canvasMeasure(
  ctx: { measureText(text: string): { width: number; fontBoundingBoxAscent?: number; fontBoundingBoxDescent?: number; actualBoundingBoxAscent?: number }; font: string },
): MeasureRowText {
  return (text, style) => {
    const size = style.fontSize ?? FALLBACK_LINE;
    const weight = weightOf(style);
    ctx.font = `${style.italic === true ? 'italic ' : ''}${weight === undefined ? '' : `${weight} `}${size}px ${cssFamilyName(style.fontFamily ?? 'sans-serif')}`;
    const out = { width: ctx.measureText(text).width + trackingWidth(text, style), height: Math.ceil(size * TEXT_LINE_HEIGHT) };
    const h = ctx.measureText('H');
    if (h.fontBoundingBoxAscent === undefined || h.fontBoundingBoxDescent === undefined || h.actualBoundingBoxAscent === undefined) return out;
    const em = (v: number) => (size === 0 ? 0 : v / size);
    return { ...out, capCenter: capCenterFrom({ ascent: em(h.fontBoundingBoxAscent), descent: em(h.fontBoundingBoxDescent), capHeight: em(h.actualBoundingBoxAscent) }, size) };
  };
}

/** `measure` handed each row's face with `font` filling the family and size it leaves unset: the face the row's
 *  text node is stored in, so a relayout of its body measures what the build did. Without `measure`, the
 *  estimate a relayout makes from that face. */
export function filledMeasure(font: { fontFamily: string; fontSize: number }, measure?: MeasureRowText): MeasureRowText {
  return (text, s) => {
    const face = { ...s, fontFamily: s.fontFamily ?? font.fontFamily, fontSize: s.fontSize ?? font.fontSize };
    return measure !== undefined
      ? measure(text, face)
      : { width: estimatedWidth(text, face), height: estimatedLineHeight(face) };
  };
}
