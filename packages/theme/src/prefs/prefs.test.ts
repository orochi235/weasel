import { checkPrefScopes, openPrefsSync, prefLeaves, prefStoredSelectors, type PrefGroup, type PrefNumber } from '@weasel-js/prefs';
import { createMemoryAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveTheme } from '../model/resolveTheme';
import { defineTheme, weaselTheme } from '../model/theme';
import { themeFromPrefs, themePrefsPins, themePrefsSelection, themePrefsValues } from './pins';
import { themePrefsReferences, themePrefsSchema } from './schema';

const open = (schema: PrefGroup) => openPrefsSync(schema, { storage: createMemoryAdapter(), prefix: 't.' });

const SCHEMA = themePrefsSchema(weaselTheme);
const LEAVES = prefLeaves(SCHEMA);

describe('themePrefsSchema', () => {
  it('holds an enum for each axis, set to its default', () => {
    expect(LEAVES.get('axis.mode')).toMatchObject({ kind: 'enum', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] });
    expect(LEAVES.get('axis.density')).toMatchObject({ kind: 'enum', default: 'comfortable' });
  });

  it('holds a leaf for every token and hook, each scoped by the axes its value differs along', () => {
    const tokens = new Set([...LEAVES.keys()].map((path) => `--wzl-${path.slice(path.indexOf('.') + 1)}`));
    for (const name of Object.keys(resolveTheme(weaselTheme))) expect(tokens.has(name), name).toBe(true);
    expect(LEAVES.has('status.danger')).toBe(true);
    expect(LEAVES.get('swatch.swatch-size')).toMatchObject({ kind: 'number', default: 28 });
    for (const [path, leaf] of LEAVES) {
      if (path.startsWith('axis.')) continue;
      const differs = [...prefStoredSelectors(leaf.defaultScope)];
      const axes = ['axis.mode', 'axis.density'].filter((axis) => differs.includes(axis));
      expect(leaf.scopes, path).toEqual(axes.length ? axes.map((selector) => ({ selector })) : undefined);
    }
    expect(LEAVES.get('surface.surface')!.scopes).toEqual([{ selector: 'axis.mode' }]);
    expect(LEAVES.get('control.control-h')!.scopes).toEqual([{ selector: 'axis.density' }]);
    expect(LEAVES.get('font.font-mono')!.scopes).toBeUndefined();
    expect(checkPrefScopes(SCHEMA)).toEqual([]);
  });

  it('edits a color as hex, a dimension as a number in its unit, and anything else as CSS text', () => {
    expect(LEAVES.get('gray.gray-50')).toMatchObject({ kind: 'color', alpha: true, default: '#f5f5f6' });
    expect(LEAVES.get('motion.motion-fast')).toMatchObject({ kind: 'number', default: 120, unit: { scale: 1, suffix: 'ms' } });
    expect((LEAVES.get('z.z-modal') as PrefNumber).unit).toBeUndefined();
    expect(LEAVES.get('font.font-mono')).toMatchObject({ kind: 'string', default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' });
    expect(LEAVES.get('fg.fg-muted')?.kind).toBe('string');
  });

  it('names a token on its group\'s page without the group\'s prefix, and is still found by its whole name', () => {
    expect(LEAVES.get('button.button-pressed-surface')).toMatchObject({ name: 'pressed-surface', tags: ['button-pressed-surface'] });
    expect(LEAVES.get('surface.surface')?.name).toBe('surface');
  });

  it('splits a default only along the axes the token differs by', () => {
    const surface = LEAVES.get('surface.surface')!;
    expect(surface.defaultScope).toEqual({
      $by: 'axis.mode',
      $in: { dark: resolveTheme(weaselTheme, { mode: 'dark' })['--wzl-surface'], light: resolveTheme(weaselTheme, { mode: 'light' })['--wzl-surface'] },
    });
    expect(surface.default).toBe(resolveTheme(weaselTheme)['--wzl-surface']);
    expect(LEAVES.get('control.control-h')!.defaultScope?.$by).toBe('axis.density');
    expect(LEAVES.get('gray.gray-50')!.defaultScope).toBeUndefined();
  });

  it('reads the theme as it is from a store nothing was written to', () => {
    const store = open(SCHEMA);
    store.set('axis.mode', 'light');
    store.set('axis.density', 'compact');
    const resolved = resolveTheme(weaselTheme, { mode: 'light', density: 'compact' });
    expect(store.get('surface.surface')).toBe(resolved['--wzl-surface']);
    expect(`${store.get('control.control-h') as number}px`).toBe(resolved['--wzl-control-h']);
    expect(themePrefsPins(store)).toEqual({});
    expect(themePrefsSelection(store)).toEqual({ mode: 'light', density: 'compact' });
  });
});

describe('a store over a theme, back as a theme', () => {
  it('pins a leaf that was set, a split one by axis, and leaves the rest to the theme', () => {
    const store = open(SCHEMA);
    store.set('gray.gray-50', '#ff3366');
    store.set('surface.surface', '#fffdf8', { at: { 'axis.mode': 'light' } });
    store.set('motion.motion-fast', 90);
    const dark = resolveTheme(weaselTheme)['--wzl-surface'];
    expect(themePrefsPins(store)).toEqual({
      'gray-50': '#ff3366',
      surface: { by: 'mode', dark, light: '#fffdf8' },
      'motion-fast': '90ms',
    });
  });

  it('resolves and rebases like a theme defined with those pins', () => {
    const store = open(SCHEMA);
    store.set('axis.mode', 'light');
    store.set('accent.accent-base', '#ff3366');
    store.set('surface.surface', '#fffdf8');
    const theme = themeFromPrefs(store, weaselTheme);
    expect(theme.name).toBe('weasel-prefs');
    const byHand = defineTheme({ name: 'x', pins: { 'accent-base': { by: 'mode', light: '#ff3366' }, surface: { by: 'mode', light: '#fffdf8' } } });
    expect(resolveTheme(theme, themePrefsSelection(store))).toEqual(resolveTheme(byHand, { mode: 'light' }));
    expect(resolveTheme(theme, { mode: 'light' })['--wzl-accent']).toBe('#ff3366');
    expect(resolveTheme(theme)).toEqual(resolveTheme(weaselTheme));
  });

  it('follows the theme again once the leaf is reset', () => {
    const store = open(SCHEMA);
    store.set('accent.accent-base', '#ff3366');
    store.reset('accent.accent-base');
    expect(themePrefsPins(store)).toEqual({});
  });

  it('pins a hook, which the base theme does not declare', () => {
    const store = open(SCHEMA);
    store.set('swatch.swatch-size', 20);
    expect(resolveTheme(themeFromPrefs(store, weaselTheme))['--wzl-swatch-size' as never]).toBe('20px');
  });

  it('pins no hook held at its own fallback, which kit CSS resolves per element', () => {
    const store = open(SCHEMA);
    store.setAuto('button.button-h', false);
    expect(themePrefsPins(store)).toEqual({});
    const lit = defineTheme({ name: 'lit', pins: { 'field-border': { by: 'mode', light: '2px solid red' } } });
    const split = open(themePrefsSchema(lit));
    split.setAuto('field.field-border', false);
    expect(themePrefsPins(split)).toEqual({ 'field-border': { by: 'mode', light: '2px solid red' } });
  });
});

describe('a hook whose fallback is no value to pin', () => {
  it('shows unset with no default, pins nothing from an empty field, and pins what is typed', () => {
    expect(LEAVES.get('dialog.dialog-top')).toMatchObject({ kind: 'string', default: '', auto: { on: true, value: '' } });
    const store = open(SCHEMA);
    store.setAuto('dialog.dialog-top', false);
    expect(themePrefsPins(store)).toEqual({});
    store.set('dialog.dialog-top', '10%');
    expect(themePrefsPins(store)).toEqual({ 'dialog-top': '10%' });
  });
});

describe('a hook whose reads fall back to different values', () => {
  it('shows unset with no default, keeping a number in its unit, and pins any value typed', () => {
    expect(LEAVES.get('button.button-icon-size')).toMatchObject({ kind: 'number', unit: { scale: 1, suffix: 'px' }, default: undefined });
    const store = open(SCHEMA);
    store.setAuto('button.button-icon-size', false);
    expect(themePrefsPins(store)).toEqual({});
    store.set('button.button-icon-size', 14);
    expect(themePrefsPins(store)).toEqual({ 'button-icon-size': '14px' });
  });

  it('pins none, the listed fallback of a bevel, where it is typed', () => {
    expect(LEAVES.get('bevel.bevel-pressed')).toMatchObject({ kind: 'string', default: '' });
    const store = open(SCHEMA);
    store.set('bevel.bevel-pressed', 'none');
    expect(themePrefsPins(store)).toEqual({ 'bevel-pressed': 'none' });
  });

  it('drops the shared member at an option whose own member is unset', () => {
    const theme = defineTheme({ name: 'hook-split', extends: weaselTheme, pins: { 'bevel-raised': { by: 'mode', light: 'inset 1px 1px #ffffff' } } });
    const store = open(themePrefsSchema(theme));
    store.set('bevel.bevel-raised', { $by: 'axis.mode', $else: '0 1px 0 #000000', $in: { light: '' } });
    expect(themePrefsPins(store)).toEqual({ 'bevel-raised': { by: 'mode', dark: '0 1px 0 #000000' } });
  });
});

describe('a hook held at its one fallback', () => {
  it('compares in the leaf\'s own form, so a color shown as hex is still its fallback', () => {
    const store = open(SCHEMA);
    const leaf = LEAVES.get('canvas.canvas-cut-fill')!;
    expect(leaf.kind).toBe('color');
    store.set('canvas.canvas-cut-fill', leaf.default as string);
    expect(themePrefsPins(store)).toEqual({});
  });

  it('pins the fallback where the base theme pins the hook to something else', () => {
    const fallback = LEAVES.get('field.field-border')!.default as string;
    const lit = defineTheme({ name: 'lit-all', extends: weaselTheme, pins: { 'field-border': '2px solid red' } });
    const store = open(themePrefsSchema(lit));
    store.set('field.field-border', fallback);
    expect(themePrefsPins(store)).toEqual({ 'field-border': fallback });
    const half = defineTheme({ name: 'lit-half', extends: weaselTheme, pins: { 'field-border': { by: 'mode', light: '2px solid red' } } });
    const split = open(themePrefsSchema(half));
    split.set('field.field-border', { $by: 'axis.mode', $in: { light: fallback, dark: fallback } });
    expect(themePrefsPins(split)).toEqual({ 'field-border': { by: 'mode', light: fallback } });
  });
});

describe('a pin whose reference cannot be followed', () => {
  afterEach(() => vi.restoreAllMocks());
  const base = resolveTheme(weaselTheme);
  const fgMuted = (store: ReturnType<typeof open>, selection = {}) => resolveTheme(themeFromPrefs(store, weaselTheme), selection)['--wzl-fg-muted'];

  it('is left out of the theme, and reported once, so the form still reads the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = open(SCHEMA);
    store.set('fg.fg-muted', '{accent-bsae}');
    expect(themePrefsPins(store)['fg-muted']).toMatchObject({ dark: '{accent-bsae}' });
    expect(fgMuted(store)).toBe(base['--wzl-fg-muted']);
    const fg = themePrefsValues(store, weaselTheme).values.fg as Record<string, unknown>;
    expect(fg['fg-muted']).toBe('{accent-bsae}');
    themeFromPrefs(store, weaselTheme);
    expect(warn.mock.calls.filter(([text]) => String(text).includes('accent-bsae'))).toHaveLength(1);
  });

  it('is left out where it refers to itself, and both pins of a cycle they make are', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const self = open(SCHEMA);
    self.set('fg.fg-muted', '{fg-muted}');
    expect(fgMuted(self)).toBe(base['--wzl-fg-muted']);
    const loop = open(SCHEMA);
    loop.set('fg.fg-muted', '{font-mono}');
    loop.set('font.font-mono', '{fg-muted}');
    const theme = resolveTheme(themeFromPrefs(loop, weaselTheme));
    expect(theme['--wzl-fg-muted']).toBe(base['--wzl-fg-muted']);
    expect(theme['--wzl-font-mono']).toBe(base['--wzl-font-mono']);
  });

  it('is left out only at the selections where it fails', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = open(SCHEMA);
    store.set('fg.fg-muted', { $by: 'axis.mode', $in: { light: '{nope}', dark: '{fg}' } });
    expect(fgMuted(store, { mode: 'light' })).toBe(resolveTheme(weaselTheme, { mode: 'light' })['--wzl-fg-muted']);
    expect(fgMuted(store, { mode: 'dark' })).toBe(resolveTheme(weaselTheme, { mode: 'dark' })['--wzl-fg']);
  });
});

describe('values a store kept when every token was split by every axis', () => {
  const kept = (records: Record<string, unknown>) =>
    openPrefsSync(SCHEMA, { storage: createMemoryAdapter(new Map(Object.entries(records).map(([path, value]) => [`t.${path}`, { $at: 0, value }]))), prefix: 't.' });

  it('reads a value split along an axis the token still scopes as before', () => {
    const store = kept({ 'surface.surface': { $by: 'axis.mode', $of: { dark: '#111111', light: '#eeeeee' } } });
    expect(store.get('surface.surface')).toBe('#111111');
    expect(store.get('surface.surface', { at: { 'axis.mode': 'light' } })).toBe('#eeeeee');
    expect(themePrefsPins(store)).toEqual({ surface: { by: 'mode', dark: '#111111', light: '#eeeeee' } });
  });

  it('reads a plain value as the shared one, and keeps it as that on the first write to one mode', () => {
    const store = kept({ 'surface.surface': '#222222' });
    expect(store.get('surface.surface', { at: { 'axis.mode': 'light' } })).toBe('#222222');
    store.set('surface.surface', '#fffdf8', { at: { 'axis.mode': 'light' } });
    expect(store.get('surface.surface')).toBe('#222222');
    expect(store.get('surface.surface', { at: { 'axis.mode': 'light' } })).toBe('#fffdf8');
    expect(themePrefsPins(store)).toEqual({ surface: { by: 'mode', dark: '#222222', light: '#fffdf8' } });
    expect(resolveTheme(themeFromPrefs(store, weaselTheme), { mode: 'dark' })['--wzl-surface' as never]).toBe('#222222');
  });

  it('reads a value split along an axis the token no longer scopes as before, and the first write flattens it to what reads now', () => {
    const store = kept({ 'font.font-mono': { $by: 'axis.mode', $of: { dark: 'Menlo', light: 'Monaco' } } });
    expect(store.get('font.font-mono')).toBe('Menlo');
    expect(store.get('font.font-mono', { at: { 'axis.mode': 'light' } })).toBe('Monaco');
    store.set('font.font-mono', 'Iosevka');
    expect(store.get('font.font-mono', { at: { 'axis.mode': 'light' } })).toBe('Iosevka');
    const control = kept({ 'control.control-h': { $by: 'axis.mode', $of: { dark: { $by: 'axis.density', $of: { compact: 20, comfortable: 24 } }, light: 30 } } });
    expect(control.get('control.control-h', { at: { 'axis.density': 'compact' } })).toBe(20);
    control.set('control.control-h', 26, { at: { 'axis.density': 'roomy' } });
    expect(control.get('control.control-h')).toBe(24);
    expect(control.get('control.control-h', { at: { 'axis.density': 'compact' } })).toBe(24);
    expect(control.get('control.control-h', { at: { 'axis.density': 'roomy' } })).toBe(26);
  });
});

describe('a token that asks to be scoped by an axis', () => {
  it('is scoped by it even where its value does not differ along it', () => {
    const theme = defineTheme({ name: 'scoped', pins: { 'gray-50': { value: '#f5f5f6', scope: ['mode'] } } });
    expect(prefLeaves(themePrefsSchema(theme)).get('gray.gray-50')!.scopes).toEqual([{ selector: 'axis.mode' }]);
  });

  it('is scoped by it when the ask sits on any branch of a split definition', () => {
    const theme = defineTheme({
      name: 'scoped-branch',
      extends: weaselTheme,
      pins: { 'gray-50': { by: 'density', compact: '#000000', comfortable: '#000000', roomy: { value: '#000000', scope: ['mode'] } } },
    });
    expect(prefLeaves(themePrefsSchema(theme)).get('gray.gray-50')!.scopes).toEqual([{ selector: 'axis.mode' }]);
  });
});

describe('a token the manifest does not list', () => {
  it('is grouped the way the manifest groups its siblings', () => {
    const theme = defineTheme({ name: 'extra', extends: weaselTheme, pins: { 'danger-extra': '#ff0000' } });
    expect(prefLeaves(themePrefsSchema(theme)).has('status.danger-extra')).toBe(true);
  });
});

describe('themePrefsValues', () => {
  it('reads an unset alias from the pinned theme, where the store reads it from the base', () => {
    const store = open(SCHEMA);
    store.set('accent.accent-base', '#ff3366');
    const pinned = resolveTheme(themeFromPrefs(store, weaselTheme));
    const { values } = themePrefsValues(store, weaselTheme);
    const accent = (values.accent as Record<string, unknown>).accent;
    expect(accent).toBe(pinned['--wzl-accent']);
    expect(accent).not.toBe(store.get('accent.accent'));
    expect((values.accent as Record<string, unknown>)['accent-base']).toBe('#ff3366');
    expect(store.values().accent).not.toBe(values.accent);
  });

  it('keeps the scopes of a set leaf, and reads an unset one split as the pinned theme has it', () => {
    const store = open(SCHEMA);
    store.set('surface.surface', '#fffdf8', { at: { 'axis.mode': 'light' } });
    const { scopes } = themePrefsValues(store, weaselTheme);
    expect(scopes.get('surface.surface')?.$in.light).toBe('#fffdf8');
    expect(scopes.get('surface.surface')).toEqual(store.scope('surface.surface'));
    expect(scopes.has('gray.gray-100')).toBe(false);
  });

  it('reads a split leaf with no member at the selection from the pinned theme, as the preview draws it', () => {
    const store = open(SCHEMA);
    store.set('surface.surface', { $by: 'axis.mode', $in: { dark: '#101010' } });
    store.set('axis.mode', 'light');
    const { values, scopes } = themePrefsValues(store, weaselTheme);
    expect((values.surface as Record<string, unknown>).surface).toBe(resolveTheme(weaselTheme, { mode: 'light' })['--wzl-surface']);
    expect(scopes.get('surface.surface')).toEqual(store.scope('surface.surface'));
  });
});

describe('themePrefsValues over a token leaf outside any group', () => {
  it('writes its value at its own key', () => {
    const schema: PrefGroup = {
      name: 'Loose',
      children: { axis: SCHEMA.children.axis!, 'font-mono': LEAVES.get('font.font-mono')! },
    };
    const { values } = themePrefsValues(open(schema), weaselTheme);
    expect(values['font-mono']).toBe(resolveTheme(weaselTheme)['--wzl-font-mono']);
    expect(Object.keys(values)).not.toContain('font-mon');
  });
});

describe('a theme that extends another', () => {
  it('makes leaves for its own tokens and takes a pin’s type from the token it replaces', () => {
    const acme = defineTheme({ name: 'acme', pins: { 'accent-base': '#ff3366', 'acme-gap': { value: '3px', type: 'dimension' } } });
    const leaves = prefLeaves(themePrefsSchema(acme));
    expect(leaves.get('accent.accent-base')).toMatchObject({ kind: 'color', default: '#ff3366' });
    expect(leaves.get('acme.acme-gap')).toMatchObject({ kind: 'number', default: 3 });
  });
});

describe('a token named so prefs would refuse its group or its name as a key', () => {
  it('keys it where prefs accepts it, labels an unnamed group, and reads the token back from the path', () => {
    const theme = defineTheme({ name: 'odd', extends: weaselTheme, pins: {
      '-brand': { value: '#102030', type: 'color' },
      '2-up': { value: '#203040', type: 'color' },
      '42': { value: '#304050', type: 'color' },
    } });
    const schema = themePrefsSchema(theme);
    const leaves = prefLeaves(schema);
    expect(schema.children['-tokens']).toMatchObject({ name: 'Ungrouped' });
    expect(leaves.get('-tokens.-brand')).toMatchObject({ kind: 'color', default: '#102030' });
    expect(leaves.get('2-tokens.2-up')).toMatchObject({ kind: 'color', default: '#203040' });
    expect(leaves.get('42-tokens.~42')).toMatchObject({ kind: 'color', default: '#304050' });
    const store = open(schema);
    store.set('42-tokens.~42', '#ff3366');
    expect(themePrefsPins(store)).toEqual({ '42': '#ff3366' });
  });
});

describe('a hook whose value may be a gradient', () => {
  it('is edited as CSS text where the theme sets it to a color', () => {
    const solid = defineTheme({ name: 'solid', pins: { 'titlebar-surface': '#334455' } });
    expect(prefLeaves(themePrefsSchema(solid)).get('titlebar.titlebar-surface')?.kind).toBe('string');
  });
});

describe('an alias of a token edited as something else', () => {
  const theme = defineTheme({
    name: 'loose',
    extends: weaselTheme,
    pins: {
      'loose-gap': { value: '8px', type: 'string' },
      'loose-step': { value: '{loose-gap}', type: 'dimension' },
      'loose-end': { value: '{loose-step}', type: 'dimension' },
      'loose-bare': { value: '0', type: 'number' },
      'loose-px': { value: '{loose-bare}', type: 'dimension' },
      'firm-gap': { value: '8px', type: 'dimension' },
      'firm-end': { value: '{firm-gap}', type: 'dimension' },
    },
  });
  const schema = themePrefsSchema(theme);
  const at = (values: Record<string, unknown>, path: string) => (values[path.split('.')[0]!] as Record<string, unknown>)[path.split('.')[1]!];
  const path = (name: string) => [...prefLeaves(schema).keys()].find((key) => key.endsWith(`.${name}`))!;

  it.each(['loose-step', 'loose-end'])('shows the CSS %s resolves to once its target holds a calc(), and pins it', (name) => {
    const store = open(schema);
    store.set(path('loose-gap'), 'calc(1rem + 2px)');
    expect(at(themePrefsValues(store, theme).values, path(name))).toBe('calc(1rem + 2px)');
    store.set(path(name), 'calc(1rem + 2px)');
    store.set(path('loose-gap'), '3px');
    expect(resolveTheme(themeFromPrefs(store, theme))[`--wzl-${name}` as '--wzl-accent']).toBe('calc(1rem + 2px)');
  });

  it('shows a number in a unit the target takes that the alias would not', () => {
    const store = open(schema);
    store.set(path('loose-bare'), 5);
    expect(at(themePrefsValues(store, theme).values, path('loose-px'))).toBe('5');
  });

  it('stays a number where its target is one of the same unit', () => {
    expect(prefLeaves(schema).get(path('firm-end'))).toMatchObject({ kind: 'number', default: 8, unit: { suffix: 'px' } });
  });
});

describe('themePrefsReferences', () => {
  const refer = themePrefsReferences(SCHEMA);

  it('reads a whole-value var() of a token as the leaf that edits it', () => {
    expect(refer(LEAVES.get('button.button-confirm-fg')!.default)).toEqual({ property: '--wzl-fg-on-accent', path: 'fg.fg-on-accent' });
    expect(refer(' var( --wzl-gray-50 ) ')).toEqual({ property: '--wzl-gray-50', path: 'gray.gray-50' });
  });

  it('reads var() in any case, and comments where CSS takes whitespace', () => {
    expect(refer('VAR(--wzl-gray-50)')).toEqual({ property: '--wzl-gray-50', path: 'gray.gray-50' });
    expect(refer('var(/* frame */ --wzl-border /* keep in sync */)')).toEqual({ property: '--wzl-border', path: 'border.border' });
  });

  it('reads a property that is no token of the theme as a reference with no leaf', () => {
    expect(refer(LEAVES.get('button.button-surface')!.default)).toEqual({ property: '--btn-glass' });
  });

  it('reads a var() among other text, one with a fallback, or anything not text, as no reference', () => {
    expect(refer('1px solid var(--wzl-border)')).toBeUndefined();
    expect(refer('var(--wzl-border, red)')).toBeUndefined();
    expect(refer('calc(var(--btn-height) * 0.1)')).toBeUndefined();
    expect(refer(12)).toBeUndefined();
  });
});

describe('a token a theme resolves at only some selections', () => {
  const pathOf = (schema: PrefGroup, name: string) => [...prefLeaves(schema).keys()].find((path) => path.endsWith(`.${name}`))!;

  it('reads as the default selection where it is missing, in the form as in the schema', () => {
    const theme = defineTheme({ name: 'gap', extends: weaselTheme, pins: { foo: { by: 'mode', dark: '#000000' } } });
    const schema = themePrefsSchema(theme);
    const path = pathOf(schema, 'foo');
    expect(prefLeaves(schema).get(path)!.default).toBe('#000000');
    const store = open(schema);
    store.set('axis.mode', 'light');
    const { values, scopes } = themePrefsValues(store, theme);
    expect(scopes.has(path)).toBe(false);
    expect((values[path.slice(0, path.indexOf('.'))] as Record<string, unknown>).foo).toBe('#000000');
  });

  it('reads as its fallback where it is a hook', () => {
    const theme = defineTheme({ name: 'hook-gap', extends: weaselTheme, pins: { 'bevel-raised': { by: 'mode', light: 'inset 1px 1px #ffffff' } } });
    const leaf = prefLeaves(themePrefsSchema(theme)).get('bevel.bevel-raised')!;
    expect(leaf.auto?.value).toEqual({ $by: 'axis.mode', $in: { light: 'inset 1px 1px #ffffff', dark: '' } });
  });
});

describe('a dimension token at a bare 0', () => {
  it('is a number in px, so an edit pins a length', () => {
    const leaf = LEAVES.get('titlebar.titlebar-inset') as PrefNumber;
    expect(leaf.unit).toEqual({ scale: 1, suffix: 'px' });
    expect(leaf.default).toBe(0);
    const store = open(SCHEMA);
    store.set('titlebar.titlebar-inset', 4);
    expect(themePrefsPins(store)['titlebar-inset']).toBe('4px');
  });
});

describe('a duration token at a bare 0', () => {
  it('is a number in ms, so an edit pins a time', () => {
    const theme = defineTheme({ name: 'still', extends: weaselTheme, pins: { 'motion-fast': '0' } });
    const schema = themePrefsSchema(theme);
    const leaf = prefLeaves(schema).get('motion.motion-fast') as PrefNumber;
    expect(leaf.unit).toEqual({ scale: 1, suffix: 'ms' });
    expect(leaf.default).toBe(0);
    const store = open(schema);
    store.set('motion.motion-fast', 90);
    expect(themePrefsPins(store)['motion-fast']).toBe('90ms');
  });

  it('takes the unit of a selection that has one', () => {
    for (const [light, dark] of [['0', '120ms'], ['120ms', '0']]) {
      const theme = defineTheme({ name: 'still-half', extends: weaselTheme, pins: { 'motion-fast': { by: 'mode', light, dark } } });
      const leaf = prefLeaves(themePrefsSchema(theme)).get('motion.motion-fast') as PrefNumber;
      expect(leaf).toMatchObject({ kind: 'number', unit: { scale: 1, suffix: 'ms' } });
    }
  });
});
