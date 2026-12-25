import { contrast, derive, toLch } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { lookupOf } from './fixtures';
import { countTokens } from './model';
import { starterDefinition, starterParent, themeNameProblem } from './starter';

describe('starterDefinition', () => {
  const harbor = starterDefinition('harbor');
  const result = derive(harbor, { mode: 'dark' }, lookupOf(harbor));

  it("extends weasel and generates its own ramps over weasel's pins", () => {
    expect(harbor.extends).toBe('weasel');
    expect(result.issues).toEqual([]);
    expect(result.provenance['gray-800']).toMatchObject({ layer: 'ramps', pinned: false });
    expect(countTokens(harbor, result, harbor, { mode: 'dark' }).overridden).toBe(0);
  });

  it('ends its accent lighter than the brand, so accent text reads on the dark surface', () => {
    const L = (token: string) => toLch(String(result.tokens[token].value)).L;
    expect(L('accent-soft')).toBeLessThan(L('accent-base'));
    expect(L('accent-strong')).toBeGreaterThan(L('accent-base'));
    expect(contrast(String(result.tokens['accent-strong'].value), String(result.tokens['gray-800'].value))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps chroma at both ends of its accent', () => {
    for (const step of ['soft', 'strong']) expect(toLch(String(result.tokens[`accent-${step}`].value)).C).toBeGreaterThan(0.02);
  });
});

describe('starterParent', () => {
  it('extends weasel only where it is listed and is not the new theme itself, so the new theme derives', () => {
    expect(starterParent('harbor', ['weasel'])).toBe('weasel');
    expect(starterParent('harbor', [])).toBeNull();
    expect(starterParent('weasel', [])).toBeNull();
    for (const name of ['harbor', 'weasel']) {
      const def = starterDefinition(name, starterParent(name, []));
      expect(def.extends).toBeUndefined();
      expect(() => derive(def, { mode: 'dark' }, () => undefined)).not.toThrow();
    }
  });
});

describe('themeNameProblem', () => {
  it('accepts a new lowercase name and says what is wrong with anything else', () => {
    expect(themeNameProblem('harbor', ['weasel'])).toBeNull();
    expect(themeNameProblem('weasel', ['weasel'])).toBe('weasel already exists.');
    expect(themeNameProblem('Harbor', ['weasel'])).toMatch(/lowercase/);
  });

  it('refuses a name the theme store cannot save', () => {
    expect(themeNameProblem('list', [])).toMatch(/reserved/);
  });
});
