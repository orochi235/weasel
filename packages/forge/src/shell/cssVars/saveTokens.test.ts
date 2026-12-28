import { isByAxis, serializeTokenValue, textTypeOf, THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { describe, expect, it } from 'vitest';
import { derive, readsToken } from '@weasel-js/theme/engine';
import { applyScaleEdits } from './saveScales';
import { applyTokenEdits, unpinTokens } from './saveTokens';

const theme: ThemeDefinition = {
  name: 't',
  axes: {
    mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } },
    density: { default: 'comfortable', values: { compact: {}, comfortable: {} } },
  },
  ramps: { gray: { kind: 'lightness', steps: ['50', '900'], lightness: [0.97, 0.16] } },
  scales: { space: { steps: ['1', '2'], base: { by: 'density', compact: 2, comfortable: 3 }, step: 2 } },
  semantics: {
    surface: { by: 'mode', dark: { ref: 'gray-900', type: 'color' }, light: { ref: 'gray-50', type: 'color' } },
    warn: { value: '#ff0000', type: 'color', description: 'Warnings.' },
    text: { ramp: 'gray', contrast: { min: 4.5, against: ['surface'] }, type: 'color' },
    scrim: { ref: 'gray-900', alpha: 0.5, type: 'color' },
    edge: { ref: 'surface', type: 'color' },
  },
  components: {
    'panel-border-width': { value: '1px', type: 'dimension' },
    'panel-surface': { value: '{surface}', type: 'color' },
    'row-h': { by: 'density', compact: '20px', comfortable: '24px' },
  },
  pins: {
    'gray-50': { value: '#f5f5f6', type: 'color' },
    accent: { by: 'mode', dark: { value: '#5b63c9', type: 'color' }, light: { value: '#4338ca', type: 'color' } },
    line: { value: '#ffffff', type: 'color', alpha: 0.2 },
    ring: '{accent}',
    edge: { by: 'mode', light: '#eeeeee' },
  },
};

const dark = { mode: 'dark', density: 'comfortable' };

const saved = (result: ReturnType<typeof applyTokenEdits>): ThemeDefinition => {
  if (!result.ok) throw new Error(result.message);
  return result.definition;
};
const refusal = (result: ReturnType<typeof applyTokenEdits>): string => (result.ok ? '' : result.message);

describe('applyTokenEdits', () => {
  it('writes a pin, a component and a literal semantic where each is written out, keeping what sits beside the value', () => {
    const next = saved(
      applyTokenEdits(theme, { 'gray-50': '#eeeeee', 'panel-border-width': '2px', warn: '#ee0000' }, dark),
    );
    expect(next.pins?.['gray-50']).toEqual({ value: '#eeeeee', type: 'color' });
    expect(next.components?.['panel-border-width']).toEqual({ value: '2px', type: 'dimension' });
    expect(next.semantics?.warn).toEqual({ value: '#ee0000', type: 'color', description: 'Warnings.' });
  });

  it('writes only the branch the selection reads, a bare value included', () => {
    const next = saved(applyTokenEdits(theme, { accent: '#000001', 'row-h': '26px' }, dark));
    expect(next.pins?.accent).toEqual({
      by: 'mode',
      dark: { value: '#000001', type: 'color' },
      light: { value: '#4338ca', type: 'color' },
    });
    expect(next.components?.['row-h']).toEqual({ by: 'density', compact: '20px', comfortable: '26px' });
  });

  it('leaves the definition it was given alone', () => {
    const before = JSON.stringify(theme);
    applyTokenEdits(theme, { 'gray-50': '#eeeeee' }, dark);
    expect(JSON.stringify(theme)).toBe(before);
  });

  it('pins a token the theme derives over only the axis values its value varies on, leaving the derivation', () => {
    const edits = {
      'panel-surface': '#111111',
      surface: '#222222',
      text: '#333333',
      scrim: '#444444',
      line: '#555555',
      'gray-900': '#666666',
      'space-2': '9px',
    };
    const next = saved(applyTokenEdits(theme, edits, dark));
    expect(next.pins?.['panel-surface']).toEqual({ by: 'mode', dark: '#111111' });
    expect(next.pins?.surface).toEqual({ by: 'mode', dark: '#222222' });
    expect(next.pins?.text).toEqual({ by: 'mode', dark: '#333333' });
    expect(next.pins?.scrim).toBe('#444444');
    expect(next.pins?.line).toEqual({ value: '#555555', type: 'color' });
    expect(next.pins?.['gray-900']).toBe('#666666');
    expect(next.pins?.['space-2']).toEqual({ by: 'density', comfortable: '9px' });
    for (const layer of ['ramps', 'scales', 'semantics', 'components'] as const) expect(next[layer]).toEqual(theme[layer]);

    const at = (selection: Record<string, string>) => derive(next, selection).tokens;
    expect(at(dark)['panel-surface']?.value).toBe('#111111');
    expect(at({ mode: 'light', density: 'comfortable' })['panel-surface']?.value).toBe('{surface}');
    expect(at({ mode: 'light', density: 'comfortable' }).surface?.value).toEqual(derive(theme, { mode: 'light' }).tokens.surface?.value);
    expect(at({ mode: 'dark', density: 'compact' })['space-2']?.value).toBe(derive(theme, { mode: 'dark', density: 'compact' }).tokens['space-2']?.value);
    expect(at(dark)['gray-50']?.value).toBe('#f5f5f6');
  });

  it('adds the branch a pin leaves out, and splits a derived pin so its other branches keep deriving', () => {
    const next = saved(applyTokenEdits(theme, { edge: '#111111', ring: '#222222' }, dark));
    expect(next.pins?.edge).toEqual({ by: 'mode', light: '#eeeeee', dark: '#111111' });
    expect(next.pins?.ring).toEqual({ by: 'mode', light: '{accent}', dark: '#222222' });
    expect(next.semantics?.edge).toEqual(theme.semantics?.edge);
  });

  it('pins a scale step over the scale edit it was changed after', () => {
    const { steps, base } = theme.scales!.space!;
    const scaled = { ...theme, scales: { space: { steps, base, step: 4 } } };
    const next = saved(applyTokenEdits(scaled, { 'space-2': '11px' }, dark));
    expect(next.scales?.space?.step).toBe(4);
    expect(derive(next, dark).tokens['space-2']?.value).toBe('11px');
    expect(derive(next, dark).tokens['space-1']?.value).toBe(derive(scaled, dark).tokens['space-1']?.value);
  });

  it('refuses a token the theme does not define, and writes nothing', () => {
    expect(refusal(applyTokenEdits(theme, { 'gray-50': '#eeeeee', nowhere: '1px' }, dark))).toMatch(/nowhere/);
  });

  it('refuses a branched value when the selection does not say which branch', () => {
    expect(refusal(applyTokenEdits(theme, { accent: '#000001' }, { density: 'comfortable' }))).toMatch(/differs by mode/);
    expect(refusal(applyTokenEdits(theme, { 'panel-surface': '#000001' }, { density: 'comfortable' }))).toMatch(/pins\.panel-surface differs by mode/);
  });
});

describe('applyTokenEdits on a value that reads another token through var()', () => {
  const weasel = THEME_SOURCES.weasel as ThemeDefinition;

  it('keeps it at every axis value the token it reads differs by, but the one shown', () => {
    const next = saved(applyTokenEdits(weasel, { workspace: 'linear-gradient(red, blue)' }, dark));
    expect(next.pins?.workspace).toEqual({
      by: 'mode',
      light: weasel.pins?.workspace,
      dark: { ...(weasel.pins?.workspace as object), value: 'linear-gradient(red, blue)' },
    });
  });

  it('replaces it whole where nothing it reads differs by an axis, keeping its type and description', () => {
    const next = saved(applyTokenEdits(weasel, { 'font-numeric': 'Lato, serif' }, dark));
    expect(next.pins?.['font-numeric']).toEqual({ ...(weasel.pins?.['font-numeric'] as object), value: 'Lato, serif' });
  });
});

describe('applyTokenEdits on names every object answers to (found by saveTokens.pbt)', () => {
  it('refuses a token named like an Object.prototype member that the theme does not define', () => {
    expect(refusal(applyTokenEdits({ name: 't', components: { b: '1px' } }, { toString: '#111111' }, {}))).toMatch(/defines no token "toString"/);
  });

  it('writes a token named like one where the theme writes it out, rather than pinning it', () => {
    const next = saved(applyTokenEdits({ name: 't', components: { constructor: '1px' }, pins: {} }, { constructor: '2px' }, {}));
    expect(next.components).toEqual({ constructor: '2px' });
    expect(next.pins).toEqual({});
  });

  it('adds the branch of an axis value named like one, rather than reading the member', () => {
    const axes = { mode: { default: 'dark', values: { dark: {}, constructor: {} } } };
    const next = saved(applyTokenEdits({ name: 't', axes, pins: { a: { by: 'mode', dark: '1px' } } }, { a: '2px' }, { mode: 'constructor' }));
    expect(next.pins?.a).toEqual({ by: 'mode', dark: '1px', constructor: '2px' });
  });
});

describe('applyTokenEdits on a written-out entry with no branch for the selection (found by saveTokens.pbt)', () => {
  it('pins the value there, since the selection is known and only the branch is missing', () => {
    const axes = { mode: { default: 'a-b', values: { 'a-b': {} } } };
    const next = saved(applyTokenEdits({ name: 't', axes, components: { constructor: { by: 'mode' } }, pins: {} }, { constructor: '#111111' }, { mode: 'a-b' }));
    expect(next.pins?.constructor).toEqual({ by: 'mode', 'a-b': '#111111' });
    expect(new Map(Object.entries(derive(next, { mode: 'a-b' }).tokens)).get('constructor')?.value).toBe('#111111');
  });
});

describe('unpinTokens', () => {
  const unpin = (pins: ThemeDefinition['pins'], tokens = ['space-1', 'space-2']) => saved(unpinTokens({ ...theme, pins }, tokens, dark)).pins;

  it('takes a pin off at the selection alone, so the scale gives the step there and the pin everywhere else', () => {
    expect(unpin({ 'space-1': { by: 'density', compact: '7px', comfortable: '9px' } })).toEqual({ 'space-1': { by: 'density', compact: '7px' } });
    expect(unpin({ 'space-1': { by: 'density', comfortable: '9px' } })).toEqual({});
    expect(unpin({ 'space-1': '9px' })).toEqual({ 'space-1': { by: 'density', compact: '9px' } });
    expect(unpin({ 'space-1': { by: 'density', compact: '7px' } })).toEqual({ 'space-1': { by: 'density', compact: '7px' } });
  });

  it('splits a pin branched on one axis only where the token varies on another too', () => {
    expect(unpin({ 'space-1': { by: 'mode', dark: '9px', light: '8px' } })).toEqual({
      'space-1': { by: 'mode', dark: { by: 'density', compact: '9px' }, light: '8px' },
    });
  });

  it('leaves every step at what its saved scale generates, and other densities as they were', () => {
    const at = (def: ThemeDefinition, density: string) => derive(def, { mode: 'dark', density }).tokens;
    const pinned = saved(applyTokenEdits(theme, { 'space-1': '9px' }, dark));
    const scaled = saved(applyScaleEdits(pinned, { space: { base: 5, rule: { kind: 'step', step: 2 } } }, dark));
    const next = saved(unpinTokens(scaled, ['space-1', 'space-2'], dark));
    expect(['space-1', 'space-2'].map((name) => at(next, 'comfortable')[name]?.value)).toEqual(['5px', '7px']);
    for (const name of ['space-1', 'space-2']) expect(at(next, 'compact')[name]).toEqual(at(pinned, 'compact')[name]);
  });

  it('deletes a pin on a token no axis changes', () => {
    expect(unpin({ 'gray-900': '#000000', 'gray-50': '#f5f5f6' }, ['gray-900'])).toEqual({ 'gray-50': '#f5f5f6' });
  });

  it('refuses a pin when the selection does not say which branch', () => {
    const pins = { 'space-1': { by: 'density', compact: '7px', comfortable: '9px' } };
    expect(refusal(unpinTokens({ ...theme, pins }, ['space-1'], { mode: 'dark' }))).toMatch(/pins\.space-1 differs by density/);
  });
});

describe('applyTokenEdits stores edited text in the shape the token type stores', () => {
  const typed: ThemeDefinition = {
    name: 'typed',
    semantics: { leading: { value: 1.4, type: 'number' }, 'weight-bold': { value: 600, type: 'fontWeight' } },
    components: {
      'panel-title-font': { value: ['Oswald', 'sans-serif'], type: 'fontFamily' },
      'title-font': { value: ['{font-ui}', 'serif'], type: 'fontFamily' },
    },
    pins: {
      'ease-out-back': { value: [0.34, 1.56, 0.64, 1], type: 'cubicBezier' },
      'font-ui': { by: 'mode', dark: { value: ['Inter', 'sans-serif'], type: 'fontFamily' }, light: { value: ['Arial'], type: 'fontFamily' } },
    },
    axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } },
  };
  const at = { mode: 'dark' };

  it('writes a curve, a font stack, a weight and a number as a list or a number', () => {
    const next = saved(
      applyTokenEdits(typed, { 'ease-out-back': 'cubic-bezier(0.3, 1.5, 0.6, 1)', 'font-ui': 'Inter, serif', leading: '1.5', 'weight-bold': '500' }, at),
    );
    expect(next.pins?.['ease-out-back']).toEqual({ value: [0.3, 1.5, 0.6, 1], type: 'cubicBezier' });
    expect(next.pins?.['font-ui']).toEqual({ by: 'mode', dark: { value: ['Inter', 'serif'], type: 'fontFamily' }, light: { value: ['Arial'], type: 'fontFamily' } });
    expect(next.semantics?.leading).toEqual({ value: 1.5, type: 'number' });
    expect(next.semantics?.['weight-bold']).toEqual({ value: 500, type: 'fontWeight' });
  });

  it('replaces a written-out list in place, and pins over a list holding a reference', () => {
    const next = saved(applyTokenEdits(typed, { 'panel-title-font': 'Oswald, serif', 'title-font': 'Lato' }, at));
    expect(next.components?.['panel-title-font']).toEqual({ value: ['Oswald', 'serif'], type: 'fontFamily' });
    expect(next.pins?.['panel-title-font']).toBeUndefined();
    expect(next.components?.['title-font']).toEqual(typed.components?.['title-font']);
    // Its reference varies by mode, so the pin covers only the mode the trial shows.
    expect(next.pins?.['title-font']).toEqual({ by: 'mode', dark: ['Lato'] });
  });

  it('pins a derived token in its type\'s shape', () => {
    const derivedWeight: ThemeDefinition = { name: 'd', semantics: { base: { value: 300, type: 'fontWeight' }, bold: { ref: 'base', type: 'fontWeight' } } };
    expect(saved(applyTokenEdits(derivedWeight, { bold: '500' }, {})).pins?.bold).toBe(500);
  });

  it('gives back the same definition for every written-out value saved as it serializes', () => {
    const definitions = [typed, theme, ...Object.values(THEME_SOURCES).filter((d): d is ThemeDefinition => d !== undefined)];
    const layers = ['pins', 'semantics', 'components'] as const;
    let checked = 0;
    for (const definition of definitions) {
      const selection = Object.fromEntries(Object.entries(definition.axes ?? {}).map(([axis, def]) => [axis, def.default]));
      for (const [i, layer] of layers.entries()) {
        for (const [token, entry] of Object.entries(definition[layer] ?? {})) {
          // The first layer holding a token is the one a save writes.
          if (layers.slice(0, i).some((earlier) => Object.hasOwn(definition[earlier] ?? {}, token))) continue;
          if (isByAxis(entry)) continue;
          const object = typeof entry === 'object' && !Array.isArray(entry) ? (entry as { value?: unknown; type?: string; alpha?: number }) : null;
          const value = object ? object.value : entry;
          if (value === undefined || object?.alpha !== undefined || readsToken(value)) continue;
          const text = serializeTokenValue(textTypeOf(object?.type, value), value as never);
          const result = applyTokenEdits(definition, { [token]: text }, selection);
          if (!result.ok) continue;
          checked++;
          expect([definition.name, token, result.definition]).toEqual([definition.name, token, definition]);
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});
