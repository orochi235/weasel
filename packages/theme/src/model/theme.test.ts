import { describe, expect, it } from 'vitest';
import { derive } from '../engine/derivation/derive';
import { fromDtcg } from './dtcg/fromDtcg';
import { bake } from '../engine/bake';
import { THEME_SOURCES } from '../generated/themes';
import { enumerateAxisChoices } from './axes';
import type { ThemeDefinition } from './definition';
import { resolveTheme, themeAxes } from './resolveTheme';
import { defineTheme, weaselTheme, type Theme, type ThemeInput } from './theme';

describe('defineTheme', () => {
  it('defaults to extending the built-in theme', () => {
    const t = defineTheme({ name: 'acme' });
    expect(t.extends).toBe(weaselTheme);
    expect(themeAxes(t).mode.default).toBe('dark');
  });

  it('normalizes a bare pin that replaces nothing', () => {
    const t = defineTheme({ name: 'acme', pins: { 'probe-tone': '#ff0000' } });
    expect(t.tokens['probe-tone']).toEqual({ type: 'unknown', value: '#ff0000', alpha: undefined, description: undefined });
  });

  it('gives a bare pin the type and description of the token it replaces, wherever they differ', () => {
    const t = defineTheme({ name: 'acme', pins: { 'accent-base': '#ff0000' } });
    expect(t.tokens['accent-base']).toEqual({
      by: 'mode',
      dark: { type: 'color', value: '#ff0000', alpha: undefined, description: 'Periwinkle. Anchors primary actions on dark surfaces.' },
      light: { type: 'color', value: '#ff0000', alpha: undefined, description: 'Indigo. Anchors primary actions on light surfaces.' },
    });
  });

  it('keeps a pin that varies by mode', () => {
    const t = defineTheme({ name: 'acme', pins: { 'probe-tone': { by: 'mode', light: '#eeeeee' } } });
    expect(t.tokens['probe-tone']).toEqual({ by: 'mode', light: { type: 'unknown', value: '#eeeeee', alpha: undefined, description: undefined } });
  });

  describe('lays pins over components as bake does', () => {
    const lookup = (name: string) => (name === 'weasel' ? THEME_SOURCES.weasel : undefined);
    const agree = (definition: Omit<ThemeDefinition, 'extends'>) => {
      const ours = defineTheme({ ...definition, extends: weaselTheme } as ThemeInput);
      const baked = bake({ ...definition, extends: 'weasel' }, lookup);
      const theirs: Theme = { name: baked.name, extends: weaselTheme, axes: baked.axes, tokens: baked.tokens };
      for (const sel of enumerateAxisChoices(themeAxes(ours))) expect(resolveTheme(ours, sel)).toEqual(resolveTheme(theirs, sel));
    };

    it('keeps a plain component where a partial pin leaves it', () => {
      const definition = { name: 'probe', components: { 'probe-gap': '8px' }, pins: { 'probe-gap': { by: 'mode', light: '12px' } } };
      agree(definition);
      const dark = resolveTheme(defineTheme({ ...definition, extends: weaselTheme }), { mode: 'dark' }) as Record<string, string>;
      expect(dark['--wzl-probe-gap']).toBe('8px');
    });

    it('keeps a component varying by another axis where a partial pin leaves it', () => {
      agree({
        name: 'probe',
        components: { 'probe-gap': { by: 'density', compact: '4px', comfortable: '8px', roomy: '12px' } },
        pins: { 'probe-gap': { by: 'mode', light: { by: 'density', roomy: '20px' } } },
      });
    });

    it('gives a bare pin over an inherited typed token that token\'s serializer', () => {
      agree({ name: 'probe', pins: { 'font-ui': ['Segoe UI', 'sans-serif'], 'ease-in-cubic': [0.1, 0.2, 0.3, 0.4] } });
      const resolved = resolveTheme(defineTheme({ name: 'probe', pins: { 'ease-in-cubic': [0.1, 0.2, 0.3, 0.4] } })) as Record<string, string>;
      expect(resolved['--wzl-ease-in-cubic']).toBe('cubic-bezier(0.1, 0.2, 0.3, 0.4)');
    });
  });

  it('refuses a definition name as extends, and says to pass the Theme', () => {
    expect(() => defineTheme({ name: 'x', extends: 'weasel' as never })).toThrow(
      'Theme "x" extends "weasel" by name; defineTheme needs the Theme itself (e.g. weaselTheme), not a definition\'s name.',
    );
  });

  it('can opt out of the base entirely', () => {
    expect(defineTheme({ name: 'bare', extends: null }).extends).toBeNull();
  });

  it('refuses a definition that needs deriving, and names the engine', () => {
    expect(() => defineTheme({ name: 'x', ramps: { gray: { kind: 'lightness', steps: ['a'], lightness: [0.5, 0.5] } } })).toThrow(
      /@weasel-js\/theme\/engine/,
    );
  });

  it('refuses a token name a custom property cannot carry, as derive does', () => {
    expect(() => defineTheme({ name: 'x', pins: { 'font size': '12px' } })).toThrow(/"font size" cannot name a token/);
    expect(() => defineTheme({ name: 'x', components: { 'a.b': '1px' } })).toThrow(/"a\.b" cannot name a token/);
  });

  it('exposes the built-in theme with both modes', () => {
    expect(Object.keys(weaselTheme.axes.mode.values).sort()).toEqual(['dark', 'light']);
  });

  it('refuses an axis whose default names none of its values, or its parent\'s', () => {
    expect(() => defineTheme({ name: 'x', axes: { density: { default: 'cozy', values: { compact: {} } } } })).toThrow(
      /axis "density" defaults to "cozy"/,
    );
    expect(() => defineTheme({ name: 'x', axes: { mode: { default: 'light', values: { dim: {} } } } })).not.toThrow();
  });

  it('refuses an axis value named "by", or whose scheme is not dark or light', () => {
    expect(() => defineTheme({ name: 'x', axes: { mode: { default: 'dark', values: { dark: {}, by: {} } } } })).toThrow(/"by" is reserved/);
    const scheme = { scheme: 'dim' } as unknown as { scheme: 'dark' };
    expect(() => defineTheme({ name: 'x', axes: { mode: { default: 'dark', values: { dark: scheme } } } })).toThrow(/neither "dark" nor "light"/);
  });

  it('refuses axes whose names HTML would write as one attribute, counting the axes it inherits', () => {
    const axis = { default: 'a', values: { a: {}, b: {} } };
    expect(() => defineTheme({ name: 'x', axes: { Mode: axis } })).toThrow(/axes "mode" and "Mode" differ only by case/);
    expect(() => defineTheme({ name: 'x', axes: { Theme: axis } })).toThrow(/"Theme" is reserved/);
    expect(defineTheme({ name: 'x', extends: null, axes: { Mode: axis } }).axes).toEqual({ Mode: axis });
    const doc = { name: 'x', $extensions: { 'com.weasel.axes': { axes: { Mode: axis } } } };
    expect(() => fromDtcg(doc)).toThrow(/differ only by case/);
    const { issues } = derive({ name: 'x', axes: { Mode: axis, mode: axis } });
    expect(issues).toContainEqual({ kind: 'invalid', path: 'axes', message: expect.stringMatching(/"Mode" and "mode" differ only by case/) });
  });

  it('refuses a second axis carrying a color scheme, counting the axes it inherits', () => {
    const contrast = { default: 'high', values: { high: { scheme: 'dark' as const } } };
    expect(() => defineTheme({ name: 'x', axes: { contrast } })).toThrow(/only one axis may carry a color scheme, but mode and contrast do/);
  });

  it('refuses an axis name an attribute or selector cannot carry', () => {
    expect(() => defineTheme({ name: 'x', axes: { 'my axis': { default: 'a', values: { a: {} } } } })).toThrow(/"my axis" cannot name an axis/);
    expect(() => defineTheme({ name: 'x', axes: { 'a.b': { default: 'a', values: { a: {} } } } })).toThrow(/"a\.b" cannot name an axis/);
  });

  it('refuses a pin alpha outside 0 to 1', () => {
    expect(() => defineTheme({ name: 'x', pins: { line: { value: '{surface}', alpha: 1.5 } } })).toThrow(/alpha 1\.5 is not a number from 0 to 1/);
  });
});
