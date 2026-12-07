import type { MeasureEnv } from '@weasel-js/ui-logic';
import type { ResolvedTheme } from '@weasel-js/theme';
import { hudMeasureEnv, lineExtent } from '../measureEnv';

/** The weights a HUD menu draws a row's label in: regular, and bold for the current row. The theme's weight tokens
 *  are for the DOM's faces; the HUD's family often has one face, which the renderer makes bold itself. */
export const HUD_MENU_WEIGHTS: Readonly<Record<string, string>> = {
  '--wzl-font-weight-normal': '400', '--wzl-font-weight-bold': '700',
};

/** A menu's {@link MeasureEnv}: `tokens`, with the weights {@link HUD_MENU_WEIGHTS} names, and text as wide as `width`
 *  says in a weight, which is the menu's own measure, or an estimate before the hud has drawn. Ascents come from
 *  `family`'s face, and are estimated while `family` is `''`. */
export function menuMeasureEnv(
  tokens: ResolvedTheme, family: string, width: (text: string, fontSize: number, weight: number) => number,
): MeasureEnv {
  const { token } = hudMeasureEnv({ tokens, defaultFont: family }, undefined, HUD_MENU_WEIGHTS);
  return {
    token,
    text: (text, font) => ({
      width: width(text, font.size, font.weight ?? 400),
      ...(family === '' ? { ascent: font.size * 0.8, descent: font.size * 0.2 } : lineExtent(family, font.size)),
    }),
  };
}
