import { describe, it, expect } from 'vitest';
import { toDtcg } from '../../engine/emit/dtcg';
import { fromDtcg } from './fromDtcg';
import { resolveTheme } from '../resolveTheme';

describe('fromDtcg', () => {
  it('gives a mode named toString that the axes extension leaves out no scheme, not a built-in', () => {
    const theme = fromDtcg({
      name: 'acme',
      modes: { dark: { color: { $type: 'color', surface: { $value: '#000000' } } }, toString: { color: { $type: 'color', surface: { $value: '#ffffff' } } } },
      $extensions: { 'com.weasel.axes': { axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' } } } } } },
    });
    expect(Object.hasOwn(theme.axes.mode!.values, 'toString')).toBe(true);
    expect(theme.axes.mode!.values.toString).toEqual({});
    expect(resolveTheme(theme, { mode: 'toString' })['--wzl-surface']).toBe('#ffffff');
  });

  it('builds a Theme from a DTCG document', () => {
    const theme = fromDtcg({
      name: 'acme',
      defaultMode: 'dark',
      primitives: { color: { $type: 'color', 'accent-base': { $value: '#ff0000' } } },
      modes: { dark: { color: { $type: 'color', surface: { $value: '#000000' } } } },
    });
    expect(theme.name).toBe('acme');
    expect(resolveTheme(theme, { mode: 'dark' })['--wzl-accent']).toBe('#ff0000');
    expect(resolveTheme(theme, { mode: 'dark' })['--wzl-surface']).toBe('#000000');
  });

  it('falls through to the base theme’s other modes when the document declares one', () => {
    const theme = fromDtcg({ name: 'one', modes: { dark: { color: { $type: 'color', accent: { $value: '#ff0000' } } } } });
    expect(resolveTheme(theme, { mode: 'light' })['--wzl-surface']).toBe('#f5f5f6');
    expect(resolveTheme(theme, { mode: 'dark' })['--wzl-accent']).toBe('#ff0000');
  });

  it('throws on a document with no name', () => {
    expect(() => fromDtcg({ primitives: {}, modes: {} })).toThrow(/name/i);
  });

  it('loads a document with no axes extension as mode-only, as before', () => {
    const theme = fromDtcg({
      name: 'plain',
      extends: null,
      defaultMode: 'light',
      primitives: { dimension: { $type: 'dimension', gap: { $value: '4px' } } },
      modes: {
        dark: { color: { $type: 'color', surface: { $value: '#000000' } } },
        light: { color: { $type: 'color', surface: { $value: '#ffffff' } } },
      },
    });
    expect(theme.axes).toEqual({ mode: { default: 'light', values: { dark: {}, light: {} } } });
    expect(theme.tokens).toEqual({
      gap: { type: 'dimension', value: '4px', alpha: undefined, description: undefined },
      surface: {
        by: 'mode',
        dark: { type: 'color', value: '#000000', alpha: undefined, description: undefined },
        light: { type: 'color', value: '#ffffff', alpha: undefined, description: undefined },
      },
    });
  });

  it('leaves a mode without a token named like an Object.prototype member to the base', () => {
    const theme = fromDtcg({
      name: 'proto',
      extends: null,
      modes: {
        dark: { color: { $type: 'color', constructor: { $value: '#000000' } } },
        light: { color: { $type: 'color', surface: { $value: '#ffffff' } } },
      },
    });
    expect(theme.tokens.constructor).toEqual({
      by: 'mode', dark: { type: 'color', value: '#000000', alpha: undefined, description: undefined },
    });
  });

  it('ignores an extension namespace it does not own', () => {
    const doc = { name: 'x', extends: null, primitives: { dimension: { $type: 'dimension', gap: { $value: '4px' } } } };
    const theme = fromDtcg({ ...doc, $extensions: { 'com.example.other': { anything: true } } });
    expect(theme).toEqual(fromDtcg(doc));
  });

  it('defaults mode to the only mode a document with no base declares', () => {
    const theme = fromDtcg({ name: 'one', extends: null, modes: { light: { color: { $type: 'color', surface: { $value: '#ffffff' } } } } });
    expect(theme.axes.mode!.default).toBe('light');
    expect(resolveTheme(theme)['--wzl-surface']).toBe('#ffffff');
  });

  it('refuses an axis default that names none of its values', () => {
    const modes = { light: { color: { $type: 'color', surface: { $value: '#ffffff' } } } };
    expect(() => fromDtcg({ name: 'one', extends: null, defaultMode: 'foo', modes })).toThrow(/axis "mode" defaults to "foo"/);
    expect(() =>
      fromDtcg({ name: 'one', modes, $extensions: { 'com.weasel.axes': { axes: { density: { default: 'cozy', values: { compact: {} } } } } } }),
    ).toThrow(/axis "density" defaults to "cozy"/);
  });

  it('refuses an axis name defineTheme refuses', () => {
    const doc = (name: string) => ({ name: 'one', $extensions: { 'com.weasel.axes': { axes: { [name]: { default: 'a', values: { a: {} } } } } } });
    expect(() => fromDtcg(doc('theme'))).toThrow(/"theme" is reserved/);
    expect(() => fromDtcg(doc('my axis'))).toThrow(/"my axis" cannot name an axis/);
  });

  it('refuses a mode named "by" in the document\'s modes', () => {
    const surface = (v: string) => ({ color: { $type: 'color', surface: { $value: v } } });
    const doc = { name: 'one', modes: { by: surface('#000000'), dark: surface('#ffffff') } };
    expect(() => fromDtcg(doc)).toThrow(/"by" is reserved/);
  });
});

describe('fromDtcg tints', () => {
  const doc = (tints: unknown) => ({ name: 'acme', $extensions: { 'com.weasel.tints': tints } });

  it('refuses a tint list that is no color list', () => {
    for (const bad of [{}, { foo: 1 }, [1], [{ ref: 3 }], [{ ref: 'a', index: -1 }], { ramp: 2 }, { generate: { count: 0 } }]) {
      expect(() => fromDtcg(doc(bad)), JSON.stringify(bad)).toThrow(/com\.weasel\.tints/);
    }
  });

  it('keeps every serializable form', () => {
    for (const good of [[{ ref: 'tint', index: -1 }, '#fff'], ['#fff', { ref: 'accent' }, { ref: 'swatch', index: 2 }, { space: 'srgb', coords: [1, 0, 0] }], { ramp: 'swatch' }, { generate: { count: 4 } }]) {
      expect(fromDtcg(doc(good)).tints).toEqual(good);
    }
  });
});

describe('fromDtcg modes over a base theme', () => {
  const surface = (hex: string) => ({ color: { $type: 'color', surface: { $value: hex } } });

  it('defaults to a mode of its own when the base default is not one of them', () => {
    const theme = fromDtcg({ name: 'acme', modes: { Light: surface('#ffffff'), Dark: surface('#000000') } });
    expect(theme.axes.mode!.default).toBe('Light');
    expect(resolveTheme(theme)['--wzl-surface']).toBe('#ffffff');
  });

  it('keeps the base default when the document names that mode', () => {
    const theme = fromDtcg({ name: 'acme', modes: { light: surface('#ffffff'), dark: surface('#000000') } });
    expect(theme.axes.mode!.default).toBe('dark');
  });

  it('keeps the base color-scheme of a mode the document declares without the axes extension', () => {
    const theme = fromDtcg({ name: 'acme', modes: { light: surface('#ffffff'), dark: surface('#000000') } });
    expect(theme.axes.mode!.values).toEqual({ light: { scheme: 'light' }, dark: { scheme: 'dark' } });
  });
});

describe('fromDtcg modes the document has no group for', () => {
  const fg = (hex: string) => ({ color: { $type: 'color', fg: { $value: hex } } });
  const axes = { mode: { default: 'light', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } };
  const fgAt = (theme: ReturnType<typeof fromDtcg>, selection: Record<string, string>) => resolveTheme(theme, selection)['--wzl-fg'];

  it('takes the document\'s primitive in a mode only the base theme declares', () => {
    const theme = fromDtcg({ name: 'acme', primitives: fg('#111111'), modes: { light: fg('#222222') } });
    expect(fgAt(theme, { mode: 'dark' })).toBe('#111111');
    expect(fgAt(theme, { mode: 'light' })).toBe('#222222');
  });

  it('takes an override layer\'s primitive there too', () => {
    const density = { default: 'comfortable', values: { comfortable: {}, compact: {} } };
    const overrides = { 'density=compact': { primitives: fg('#333333'), modes: { light: fg('#444444') } } };
    const theme = fromDtcg({ name: 'acme', primitives: fg('#111111'), $extensions: { 'com.weasel.axes': { axes: { density }, varies: { fg: ['density'] }, overrides } } });
    expect(fgAt(theme, { mode: 'dark', density: 'compact' })).toBe('#333333');
    expect(fgAt(theme, { mode: 'light', density: 'compact' })).toBe('#444444');
    expect(fgAt(theme, { mode: 'dark', density: 'comfortable' })).toBe('#111111');
  });

  it('keeps the modes the axes extension declares, and their schemes and default, with no mode group at all', () => {
    const theme = fromDtcg({ name: 'flat', extends: null, primitives: fg('#111111'), $extensions: { 'com.weasel.axes': { axes } } });
    expect(theme.axes).toEqual(axes);
    expect(fgAt(theme, { mode: 'dark' })).toBe('#111111');
    const back = fromDtcg({ ...JSON.parse(JSON.stringify(toDtcg(theme))), extends: null });
    expect(back).toEqual(theme);
  });

  it('takes a declared mode with no group as the default', () => {
    const theme = fromDtcg({ name: 'part', extends: null, primitives: fg('#111111'), modes: { dark: fg('#000000') }, $extensions: { 'com.weasel.axes': { axes } } });
    expect(fgAt(theme, {})).toBe('#111111');
    expect(fgAt(theme, { mode: 'dark' })).toBe('#000000');
  });
});

describe('fromDtcg aliases naming a group', () => {
  const gap = { dimension: { $type: 'dimension', gap: { $value: '4px' } } };
  const edge = (alias: string) => ({ color: { $type: 'color', edge: { $value: alias } } });

  it('refuses one whose target the document has only in another group', () => {
    expect(() => fromDtcg({ name: 'x', extends: null, primitives: { ...gap, ...edge('{color.gap}') } })).toThrow(
      'Token "edge" aliases "{color.gap}", but "gap" is in the group "dimension"',
    );
    const overrides = { 'density=b': { primitives: edge('{color.gap}') } };
    const axes = { density: { default: 'a', values: { a: {}, b: {} } } };
    expect(() => fromDtcg({ name: 'x', extends: null, primitives: gap, $extensions: { 'com.weasel.axes': { axes, overrides } } })).toThrow(/"edge" aliases/);
  });

  it('takes a group the target has in any mode, or in the base theme', () => {
    const modes = { dark: gap, light: { number: { $type: 'number', gap: { $value: 4 } } } };
    const pad = (alias: string) => ({ number: { $type: 'number', pad: { $value: alias } } });
    expect(() => fromDtcg({ name: 'x', extends: null, primitives: pad('{number.gap}'), modes })).not.toThrow();
    const over = { number: { $type: 'number', accent: { $value: 1 } }, ...edge('{color.accent}') };
    expect(() => fromDtcg({ name: 'x', primitives: over })).not.toThrow();
  });

  it('takes an alias that names no group', () => {
    expect(() => fromDtcg({ name: 'x', extends: null, primitives: { ...gap, ...edge('{gap}') } })).not.toThrow();
  });
});
