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

export const DENSITY_GLOBAL: GlobalDeclaration = {
  label: 'Density',
  section: 'Appearance',
  default: 'comfortable',
  options: ['compact', 'comfortable', 'roomy'].map((value) => ({ value, label: capitalize(value) })),
};

/** The name of the theme the Theme global picks; a value nothing is registered under takes the default. */
export function trialThemeName(globals: StoryContext['globals']): string {
  const name = String(globals.theme);
  return Object.hasOwn(THEMES, name) ? name : DEFAULT_THEME;
}

/** The theme and density the Theme and Density globals pick; a value nothing is registered under takes the default. */
export function trialChoice(globals: StoryContext['globals']): { theme: Theme; density: string } {
  const theme = THEMES[trialThemeName(globals)]!;
  const named = DENSITY_GLOBAL.options.find((o) => o.value === globals.density);
  const density = named?.value ?? DENSITY_GLOBAL.default;
  return { theme, density };
}

/** Themes `root` from the Theme and Density globals, at `mode`; the returned function takes the theme back off. */
export function applyTrialTheme(root: HTMLElement, globals: StoryContext['globals'], mode: 'light' | 'dark'): () => void {
  const { theme, density } = trialChoice(globals);
  return applyTheme(root, theme, { mode, density });
}
