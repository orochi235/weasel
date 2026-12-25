import type { ThemeDefinition } from '@weasel-js/theme';
import { isStorableThemeName } from '@weasel-js/theme/engine';

const SPELLING = /^[a-z][a-z0-9-]*$/;

/** Why a new theme cannot take `name`, or null: the theme store's own rule decides what it can save. */
export function themeNameProblem(name: string, existing: readonly string[]): string | null {
  if (!SPELLING.test(name)) return 'Use lowercase letters, digits and hyphens, starting with a letter.';
  if (!isStorableThemeName(name)) return `${name} is reserved; the theme store cannot save it.`;
  if (existing.includes(name)) return `${name} already exists.`;
  return null;
}

/** The theme a new one extends: weasel where it is among `existing` and is not the new theme itself, else none. */
export const starterParent = (name: string, existing: readonly string[]): string | null =>
  name !== 'weasel' && existing.includes('weasel') ? 'weasel' : null;

/** A new theme: three seeds, and a gray and an accent generated from them, over `parent` or, with none, as a root theme. */
export function starterDefinition(name: string, parent: string | null = 'weasel'): ThemeDefinition {
  return {
    name,
    ...(parent === null ? {} : { extends: parent }),
    seeds: { brand: '#0b6e8a', neutralHue: 220, neutralChroma: 0.012 },
    ramps: {
      gray: {
        kind: 'lightness',
        steps: ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'],
        lightness: [0.973, 0.163],
        curve: 0.41,
        hue: '{seeds.neutralHue}',
        chroma: { peak: '{seeds.neutralChroma}', darkBias: 0.84 },
      },
      accent: {
        kind: 'lightness',
        steps: ['soft', 'base', 'strong'],
        // Around the brand's lightness (about 0.5 for the default seed), so `strong`, which accent text and hover read on
        // the dark surface, ends lighter than `base`, as weasel's own pins do.
        lightness: [0.28, 0.69],
        anchor: { base: '{seeds.brand}' },
        chroma: { peak: 0, lightBias: 1, darkBias: 1 },
      },
    },
  };
}
