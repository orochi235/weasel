import type { FontSpec, InlineDirection, MeasureEnv, TextExtent } from '@weasel-js/ui-logic';
import { cachedFontVariant, faceMetricsOf, glyphMetricsOf } from '@weasel-js/font';
import { expandVars, type ResolvedTheme } from '@weasel-js/theme';
import { textLine, textWidth, type TextFaceStyle, type TextMeasure } from './menu/textWidth';
import { getOwn } from '@weasel-js/registry';

/**
 * A HUD's {@link MeasureEnv}: tokens from its resolved theme, and text measured in `font`, the face a widget draws
 * with, whatever family the component asks for, in the weight and style the component asks for. `overrides`
 * set tokens over the theme: a widget option that stands for one (`fontSize` for `--wzl-field-font-size`). It reads the
 * way `ctx` does.
 */
export function hudMeasureEnv(
  ctx: { tokens: ResolvedTheme; defaultFont: string; direction?: InlineDirection }, font?: string, overrides?: Readonly<Record<string, string>>,
): MeasureEnv {
  const family = font ?? ctx.defaultFont;
  const tokens = ctx.tokens as Readonly<Record<string, string>>;
  return {
    direction: () => ctx.direction ?? 'ltr',
    token(name) {
      const raw = (overrides && getOwn(overrides, name)) ?? getOwn(tokens, name);
      return raw !== undefined && /var\(/i.test(raw) ? expandVars(raw, overrides ? { ...tokens, ...overrides } : tokens) : raw;
    },
    text: (text, spec) => {
      const weight = spec.weight ?? 400, style = spec.style ?? 'normal';
      return { width: textWidth(text, spec.size, family, weight, style), ...lineExtent(family, spec.size, weight, style) };
    },
  };
}

/** Where text `width` wide starts in `part`, a part's rect, to sit on the side it reads from. */
export function startX(part: { x: number; width: number }, width: number, direction: InlineDirection | undefined): number {
  return direction === 'rtl' ? part.x + part.width - width : part.x;
}

/** The ascent and descent a line of `size` px text in `family`, `weight`, and `style` is set with: its face's, else an
 *  estimate. */
export function lineExtent(
  family: string, size: number, weight = 400, style: TextFaceStyle = 'normal',
): Omit<TextExtent, 'width'> {
  const face = cachedFontVariant(family, weight, style);
  const metrics = glyphMetricsOf(face);
  const cap = faceMetricsOf(face)?.capHeight;
  const em = metrics ? size / metrics.size : 0;
  return {
    ascent: metrics ? metrics.ascent * em : size * 0.8,
    descent: metrics?.descent !== undefined ? metrics.descent * em : size * 0.2,
    ...(cap !== undefined ? { capHeight: cap * size } : {}),
  };
}

/** A {@link FontSpec}'s face in a HUD's `family`: the text command's font, and the measure that lays text out in that
 *  same face, for `ellipsize` and for where right-to-left text starts. One face for both, so what is drawn is what was
 *  fitted. */
export interface HudFace {
  readonly font: { fontFamily: string; fontSize: number; fontWeight: number; fontStyle: TextFaceStyle; direction: InlineDirection };
  /** Lays text out in this face, whatever size, family, or weight it is asked for. */
  readonly measure: TextMeasure;
  /** `text`'s width in this face. */
  width(text: string): number;
}

/** `spec`'s face in `family`, the family a HUD widget draws with. */
export function hudFace(spec: FontSpec, family: string, direction: InlineDirection = 'ltr'): HudFace {
  const fontWeight = spec.weight ?? 400, fontStyle = spec.style ?? 'normal';
  return {
    font: { fontFamily: family, fontSize: spec.size, fontWeight, fontStyle, direction },
    measure: (text) => textLine(text, spec.size, family, fontWeight, fontStyle),
    width: (text) => textWidth(text, spec.size, family, fontWeight, fontStyle),
  };
}
