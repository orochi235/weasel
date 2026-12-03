import { describe, expect, it } from 'vitest';
import { applyTrialTheme, DENSITY_GLOBAL, THEME_GLOBAL, THEMES } from './themes';

function applied(globals: Record<string, unknown>, mode: 'light' | 'dark' = 'light'): DOMStringMap {
  const root = document.createElement('div');
  applyTrialTheme(root, globals, mode);
  return root.dataset;
}

describe('the Theme global', () => {
  it('lists every registered theme, weasel first as the default', () => {
    expect(Object.keys(THEMES)).toEqual(['weasel', 'interstellar', 'win9x', 'platinum']);
    expect(THEME_GLOBAL.default).toBe('weasel');
    expect(THEME_GLOBAL.options).toEqual([
      { value: 'weasel', label: 'Weasel' },
      { value: 'interstellar', label: 'Interstellar' },
      { value: 'win9x', label: 'Win9x' },
      { value: 'platinum', label: 'Platinum' },
    ]);
  });

  it('applies the theme it names to a trial, through applyTheme, at the mode and density given', () => {
    expect(applied({ theme: 'interstellar', density: 'compact' }, 'dark')).toMatchObject({
      wzlTheme: 'interstellar',
      wzlMode: 'dark',
      wzlDensity: 'compact',
    });
    expect(applied({ theme: 'weasel' }).wzlTheme).toBe('weasel');
  });

  it('falls back to weasel, and comfortable, for values nothing is registered under', () => {
    expect(applied({ theme: 'gone', density: 'vast' })).toMatchObject({ wzlTheme: 'weasel', wzlDensity: 'comfortable' });
    expect(applied({}).wzlTheme).toBe('weasel');
    expect(applied({ theme: 'toString' }).wzlTheme).toBe('weasel');
  });
});

describe('the Density global', () => {
  it('applies every density it offers, and falls back to its own default', () => {
    for (const { value } of DENSITY_GLOBAL.options) expect(applied({ density: value }).wzlDensity).toBe(value);
    expect(applied({ density: 'vast' }).wzlDensity).toBe(DENSITY_GLOBAL.default);
  });
});
