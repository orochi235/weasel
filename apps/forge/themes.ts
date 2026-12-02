import type { GlobalDeclaration, StoryContext } from '@weasel-js/forge';
import { interstellarTheme } from '@weasel-js/labkit/theme';
import { applyTheme, defineTheme, type Theme, weaselTheme } from '@weasel-js/theme';
import { platinumTheme } from '@weasel-js/theme/themes/platinum';
import { win9xTheme } from '@weasel-js/theme/themes/win9x';

/** The themes a trial can take, by name; the first is the default. */
export const THEMES: Readonly<Record<string, Theme>> = {
  weasel: weaselTheme,
  interstellar: interstellarTheme,
  win9x: win9xTheme,
  platinum: platinumTheme,
};

const DEFAULT_THEME = Object.keys(THEMES)[0]!;

/** The workshop's chrome runs roomy, where body text is 18px; controls and values take the
 *  small step instead, the size its labels and the story tree already use. */
export const chromeTheme = defineTheme({
  name: 'forge-chrome',
  extends: interstellarTheme,
  pins: { 'font-size': { value: '{font-size-sm}', type: 'dimension' } },
});

const capitalize = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export const THEME_GLOBAL: GlobalDeclaration = {
  label: 'Theme',
  section: 'Appearance',
  default: DEFAULT_THEME,
  options: Object.keys(THEMES).map((value) => ({ value, label: capitalize(value) })),
};

const DENSITIES = ['compact', 'comfortable', 'roomy'];

/** The theme and density the Theme and Density globals pick; a value nothing is registered under takes the default. */
export function trialChoice(globals: StoryContext['globals']): { theme: Theme; density: string } {
  const named = String(globals.theme);
  const theme = Object.hasOwn(THEMES, named) ? THEMES[named]! : THEMES[DEFAULT_THEME]!;
  const density = typeof globals.density === 'string' && DENSITIES.includes(globals.density) ? globals.density : 'comfortable';
  return { theme, density };
}

/** Themes `root` from the Theme and Density globals, at `mode`. */
export function applyTrialTheme(root: HTMLElement, globals: StoryContext['globals'], mode: 'light' | 'dark'): void {
  const { theme, density } = trialChoice(globals);
  applyTheme(root, theme, { mode, density });
}
