import type { InlineDirection, MeasureEnv } from '@weasel-js/ui-logic';
import { cachedFontVariant, glyphMetricsOf } from '@weasel-js/font';
import { expandVars, type ResolvedTheme } from '@weasel-js/theme';
import { textWidth } from './menu/textWidth';
import { getOwn } from '@weasel-js/registry';

/**
 * A HUD's {@link MeasureEnv}: tokens from its resolved theme, and text measured in `font`, the face a widget draws
 * with, whatever family the component asks for. The atlas has one weight, so weight is not measured. `overrides`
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
    text: (text, spec) => ({ width: textWidth(text, spec.size, family), ...lineExtent(family, spec.size) }),
  };
}

/** Where text `width` wide starts in `part`, a part's rect, to sit on the side it reads from. */
export function startX(part: { x: number; width: number }, width: number, direction: InlineDirection | undefined): number {
  return direction === 'rtl' ? part.x + part.width - width : part.x;
}

/** The ascent and descent a line of `size` px text in `family` is set with: its face's, else an estimate. */
export function lineExtent(family: string, size: number): { ascent: number; descent: number } {
  const metrics = glyphMetricsOf(cachedFontVariant(family, 400, 'normal'));
  const em = metrics ? size / metrics.size : 0;
  return {
    ascent: metrics ? metrics.ascent * em : size * 0.8,
    descent: metrics?.descent !== undefined ? metrics.descent * em : size * 0.2,
  };
}
