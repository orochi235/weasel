import { interpolateSrgb, parseColor, rgbaToHex } from '@weasel-js/paint';
import { afterEach, describe, expect, it } from 'vitest';
import { __resetThemeSheet, applyTheme } from '../apply/applyTheme';
import { blendTheme } from './blendTheme';
import { resolveTheme } from '../model/resolveTheme';
import { defineTheme, weaselTheme } from '../model/theme';

const dark = resolveTheme(weaselTheme, { mode: 'dark' });
const light = resolveTheme(weaselTheme, { mode: 'light' });

describe('blendTheme', () => {
  it('is the theme resolved where one value holds all the weight', () => {
    expect(blendTheme(weaselTheme, { mode: { light: 1 } })).toEqual(light);
    expect(blendTheme(weaselTheme, {}, { mode: 'light' })).toEqual(light);
  });

  it('mixes a color in OKLCH from what each mode resolves it to', () => {
    const a = parseColor(dark['--wzl-surface']);
    const b = parseColor(light['--wzl-surface']);
    const [r, g, bl] = interpolateSrgb([a[0], a[1], a[2]], [b[0], b[1], b[2]], 0.25, 'oklch');
    expect(blendTheme(weaselTheme, { mode: { dark: 0.75, light: 0.25 } })['--wzl-surface']).toBe(rgbaToHex([r, g, bl, 1]));
  });

  it('mixes alpha premultiplied, as color-mix() does, so a blend toward transparent keeps its hue', () => {
    const theme = defineTheme({ name: 'x', pins: { info: { by: 'mode', dark: '#ff0000', light: 'transparent' } } });
    expect(blendTheme(theme, { mode: { dark: 1, light: 1 } })['--wzl-info']).toBe('#ff000080');
  });

  it('mixes a number in its unit, across two axes at once', () => {
    const at = (density: string): number => Number.parseFloat(resolveTheme(weaselTheme, { density })['--wzl-control-h']);
    const half = blendTheme(weaselTheme, { density: { compact: 1, roomy: 1 }, mode: { dark: 1, light: 1 } });
    expect(half['--wzl-control-h']).toBe(`${(at('compact') + at('roomy')) / 2}px`);
  });

  it('mixes a bare 0 with a length in the length\'s unit, and not with a unitless number', () => {
    const theme = defineTheme({ name: 'x', pins: { 'radius-sm': { by: 'mode', dark: '0', light: '8px' }, 'line-x': { by: 'mode', dark: '0', light: '1.5' } } });
    const half = blendTheme(theme, { mode: { dark: 1, light: 1 } });
    expect(half['--wzl-radius-sm']).toBe('4px');
    expect((half as Readonly<Record<string, string>>)['--wzl-line-x']).toBe('0.75');
  });

  it('leaves a token both modes agree on as written, and gives one that cannot mix the heaviest', () => {
    const half = blendTheme(weaselTheme, { mode: { dark: 0.4, light: 0.6 } });
    expect(half['--wzl-font-mono']).toBe(dark['--wzl-font-mono']);
    expect(half['--wzl-gray-50']).toBe(dark['--wzl-gray-50']);
    const theme = defineTheme({ name: 'x', pins: { backdrop: { by: 'mode', dark: 'none', light: 'linear-gradient(red, blue)' } } });
    expect(blendTheme(theme, { mode: { dark: 0.4, light: 0.6 } })['--wzl-backdrop']).toBe('linear-gradient(red, blue)');
  });

  it('mixes the alpha of colors that follow currentColor, and leaves them following it', () => {
    expect(blendTheme(weaselTheme, { mode: { dark: 1, light: 1 } })['--wzl-fg-muted']).toBe('rgb(from currentColor r g b / 0.74)');
    const pin = (dark: string, light: string) => {
      const theme = defineTheme({ name: 'x', pins: { info: { by: 'mode', dark, light } } });
      return blendTheme(theme, { mode: { dark: 3, light: 1 } })['--wzl-info'];
    };
    expect(pin('currentColor', 'color-mix(in srgb, currentColor 20%, transparent)')).toBe('color-mix(in srgb, currentColor 80%, transparent)');
    expect(pin('rgb(from currentColor r g b / 0.5)', 'currentColor')).toBe('rgb(from currentColor r g b / 0.5)');
    expect(pin('currentColor', '#ff0000')).toBe('currentColor');
  });

  it('blends an alias in one mode with a literal in the other like any two colors', () => {
    const theme = defineTheme({ name: 'x', pins: { surface: { by: 'mode', dark: '{gray-900}', light: '#ffffff' } } });
    const mid = blendTheme(theme, { mode: { dark: 1, light: 1 } })['--wzl-surface'];
    expect(mid).toMatch(/^#[0-9a-f]{6}$/);
    expect(mid).not.toBe('#ffffff');
    expect(mid).not.toBe(dark['--wzl-gray-900']);
  });

  it('ignores an axis the theme lacks and a value the axis lacks', () => {
    expect(blendTheme(weaselTheme, { contrast: { high: 1 }, mode: { sepia: 1 } })).toEqual(dark);
  });
});

describe('applyTheme with weights', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    document.adoptedStyleSheets = [];
    __resetThemeSheet();
  });

  it('holds the blend under the selection’s attributes, and replaces it on the next step', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const css = (): string =>
      (document.adoptedStyleSheets ?? []).flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n')
      + (document.getElementById('wzl-themes')?.textContent ?? '');
    const weights = { mode: { dark: 0.5, light: 0.5 } };
    applyTheme(el, weaselTheme, { mode: 'light' }, { weights });
    expect(el.getAttribute('data-wzl-mode')).toBe('light');
    expect(css()).toContain(`--wzl-surface: ${blendTheme(weaselTheme, weights)['--wzl-surface']}`);
    applyTheme(el, weaselTheme, { mode: 'light' });
    expect(css()).toContain(`--wzl-surface: ${light['--wzl-surface']}`);
    expect(css()).not.toContain(blendTheme(weaselTheme, weights)['--wzl-surface']);
    el.remove();
  });

  it('writes the color-scheme of the value each axis weighs most, not the selection’s', () => {
    const el = document.createElement('div');
    const css = (): string =>
      (document.adoptedStyleSheets ?? []).flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n')
      + (document.getElementById('wzl-themes')?.textContent ?? '');
    applyTheme(el, weaselTheme, { mode: 'dark' }, { weights: { mode: { dark: 0.1, light: 0.9 } } });
    expect(el.getAttribute('data-wzl-mode')).toBe('dark');
    expect(css()).toContain('color-scheme: light');
    applyTheme(el, weaselTheme, { mode: 'dark' }, { weights: { mode: { dark: 0.9, light: 0.1 } } });
    expect(css()).toContain('color-scheme: dark');
  });
});

describe('blendTheme on a stacking rank', () => {
  it('takes the heaviest selection’s z- token rather than a fraction z-index rejects', () => {
    const theme = defineTheme({
      name: 'ranked',
      extends: weaselTheme,
      pins: { 'z-modal': { by: 'mode', dark: '1000', light: '1100' } },
    });
    expect(blendTheme(theme, { mode: { dark: 2, light: 1 } })['--wzl-z-modal']).toBe('1000');
    expect(blendTheme(theme, { mode: { dark: 1, light: 2 } })['--wzl-z-modal']).toBe('1100');
  });
});
