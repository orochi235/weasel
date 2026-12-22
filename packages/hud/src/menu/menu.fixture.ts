/**
 * The theme and metrics hud's menu tests measure in. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';
import { glyphOutline, registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { resolveTheme, weaselTheme, type ResolvedTheme } from '@weasel-js/theme';
import { menuPanelMetrics, type MeasureEnv, type MenuPanelMetrics } from '@weasel-js/ui-logic';
import { menuMeasureEnv } from './menuEnv';
import type { TextLine, TextMeasure } from './textWidth';

export const THEME: ResolvedTheme = resolveTheme(weaselTheme);

/** The built-in theme's tokens with `over` on top: a test ctx's `tokens`. */
export const menuTokens = (over: Readonly<Record<string, string>> = {}): ResolvedTheme =>
  ({ ...THEME, ...over }) as ResolvedTheme;

/** A menu env in `tokens` whose text is as wide as `width` says. */
export const envOf = (tokens: ResolvedTheme, width: (text: string) => number): MeasureEnv =>
  menuMeasureEnv(tokens, '', (t) => width(t));

/** A menu env in `tokens` whose text is `perChar` px a character. */
export const charEnv = (perChar: number, tokens: ResolvedTheme = THEME): MeasureEnv =>
  envOf(tokens, (t) => t.length * perChar);

/** The built-in theme's menu metrics. */
export const THEME_METRICS: MenuPanelMetrics = menuPanelMetrics(charEnv(0));

/** A theme to size a menu in: the built-in one, or one whose sizing tokens vary. */
export const menuTheme: fc.Arbitrary<{ tokens: ResolvedTheme; m: MenuPanelMetrics }> = fc.oneof(
  fc.constant(THEME),
  fc.record({
    h: fc.integer({ min: 12, max: 40 }), s1: fc.integer({ min: 0, max: 6 }), s2: fc.integer({ min: 0, max: 8 }),
    font: fc.integer({ min: 8, max: 24 }),
  }).map(({ h, s1, s2, font }) => menuTokens({
    '--wzl-control-h-sm': `${h}px`, '--wzl-space-1': `${s1}px`, '--wzl-space-2': `${s2}px`, '--wzl-font-size': `${font}px`,
  })),
).map((tokens) => ({ tokens, m: menuPanelMetrics(charEnv(0, tokens)) }));

/** A line laid out left to right with each code point as wide as `width` grows across it: the layout of a face that
 *  does no shaping, with no bidi engine. */
export const lineBy = (width: (text: string) => number) => (text: string): TextLine => {
  const chars = Array.from(text);
  const at = [width('')];
  let prefix = '';
  for (const ch of chars) at.push(width(prefix += ch));
  return { width: at[chars.length]!, rtl: false, cells: chars.map((_, k) => ({ x: at[k]!, width: at[k + 1]! - at[k]!, rtl: false })) };
};

/** A {@link TextMeasure} whose text lays out as {@link lineBy} does with `width`. */
export const measureBy = (width: (text: string) => number): TextMeasure => (text) => lineBy(width)(text);

/** The bytes a shaper is handed for every face {@link outlineFace} registers. */
export const FACE_SFNT = new ArrayBuffer(8);

/** Register `family` as an outline face whose every glyph is `em` wide, and wait until layout can read it. Resolves
 *  with what unregisters it. */
export async function outlineFace(family: string, em: number): Promise<() => void> {
  const drop = registerFontOutlines(family, { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => em, kernOf: () => 0,
      glyphD: (cp: number) => `M0 0L${cp} 0Z`, embedding: () => ({ sfnt: FACE_SFNT } as unknown as FaceEmbedding),
    }),
  });
  glyphOutline(family, 400, 'normal', 65);
  await new Promise((r) => setTimeout(r, 0));
  return drop;
}
