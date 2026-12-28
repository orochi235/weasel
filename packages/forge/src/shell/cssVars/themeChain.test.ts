import { act, renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { derive } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it } from 'vitest';
import type { StoryGlobals } from '../../protocol/messages';
import { applyScaleEdits } from './saveScales';
import { scalesFor, scaleValuesFor } from './themeScales';
import { chainOf, DEFAULT_THEME, forgetWritten, noteGenerated, shownDefinition, useTrialTheme } from './trialTheme';
import { applyEdits, editsIn } from './useThemeSave';
import { useThemeTokens } from './useThemeTokens';

afterEach(forgetWritten);

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
/** Has pins of its own, one on an axis it only inherits, and defines no axis, scale, or seed. */
const child: ThemeDefinition = {
  name: 'child',
  extends: 'weasel',
  pins: {
    'radius-md': '7px',
    'font-size-md': { by: 'density', roomy: { value: '30px', type: 'dimension' } },
  },
};
const roomy = { mode: 'dark', density: 'roomy' };

function show(globals: StoryGlobals = {}) {
  if (!shownDefinition('child')) noteGenerated('child', child);
  return renderHook(() => {
    const theme = useTrialTheme('child', globals);
    return { theme, tokens: useThemeTokens(theme, []) };
  });
}
const valueOf = (shown: ReturnType<typeof show>, name: string) => shown.result.current.tokens.find((token) => token.name === name)?.value;

describe('a theme that extends another', () => {
  it('is shown at the values of an axis it only inherits', () => {
    const shown = show({ density: 'roomy' });
    expect(shown.result.current.theme.selection).toEqual(roomy);
    expect(valueOf(shown, '--wzl-font-size-md')).toBe('30px');
  });

  it('shows what a save into the theme it extends gives it', () => {
    const shown = show();
    const before = valueOf(shown, '--wzl-gray-50');
    act(() => noteGenerated(DEFAULT_THEME, { ...weasel, pins: { ...weasel.pins, 'gray-50': '#123456' } }));
    expect(before).not.toBe('#123456');
    expect(valueOf(shown, '--wzl-gray-50')).toBe('#123456');
  });

  it('takes edits of its own and inherited tokens into its own definition, at the shown axis values alone', () => {
    const { theme } = show({ density: 'roomy' }).result.current;
    const overrides = { '--wzl-radius-md': '9px', '--wzl-font-size-md': '31px', '--wzl-font-size-sm': '20px', '--wzl-surface': '#101010', '--wzl-space-2': '5px' };
    const edits = editsIn({ overrides, scales: {} }, theme);
    expect(edits.leftOut).toEqual([]);
    const saved = applyEdits(theme.chain!, edits, theme.selection);
    if (!saved.ok) throw new Error(saved.message);
    expect(saved.definition).toEqual({
      ...child,
      pins: {
        'radius-md': '9px',
        'font-size-md': { by: 'density', roomy: { value: '31px', type: 'dimension' } },
        'font-size-sm': { by: 'density', roomy: '20px' },
        surface: { by: 'mode', dark: '#101010' },
        'space-2': '5px',
      },
    });
    const at = (definition: ThemeDefinition, selection: Record<string, string>) => derive(definition, selection, theme.chain!.lookup).tokens;
    for (const [name, value] of Object.entries(overrides)) expect(at(saved.definition, roomy)[name.slice(6)]?.value).toBe(value);
    const other = { mode: 'light', density: 'compact' };
    for (const name of ['font-size-md', 'font-size-sm', 'surface']) expect(at(saved.definition, other)[name]?.value).toEqual(at(child, other)[name]?.value);
  });

  it('shows an inherited scale at the base and rule it inherits, whatever it pins a step to, and leaves an edit of it out', () => {
    const { theme, tokens } = show({ density: 'roomy' }).result.current;
    const shown = scalesFor(new Map(tokens.map((t) => [t.name, t.value])), {}, {}, theme).font!;
    expect(shown.base).toBe((weasel.seeds?.['ui-base'] as unknown as Record<string, number>).roomy);
    const edit = { ...shown, base: 40 };
    const overrides = Object.fromEntries(scaleValuesFor('font', edit)!);
    const edits = editsIn({ overrides, scales: { font: edit } }, theme);
    expect(edits.scales).toEqual([]);
    expect(edits.tokens).toEqual({});
    expect(edits.leftOut).toEqual([{ names: ['font-size scale', ...shown.tokens], reason: 'this theme inherits the scale "font-size" rather than defines it' }]);
  });

  it('branches a rule of its own on the axes of a seed it inherits, so the other values keep it', () => {
    const parent: ThemeDefinition = {
      name: 'p',
      axes: { mode: { default: 'a', values: { a: {}, b: {} } }, density: { default: 'x', values: { x: {}, y: {} } } },
      seeds: { r: { by: 'mode', a: 2, b: 3 } },
    };
    const own: ThemeDefinition = { name: 'c', extends: 'p', scales: { gap: { steps: ['1', '2'], base: { by: 'density', x: 4, y: 5 }, ratio: '{seeds.r}' } } };
    const { lookup } = chainOf(own, () => parent);
    const saved = applyScaleEdits(own, { gap: { base: 4, rule: { kind: 'ratio', ratio: 10 } } }, { mode: 'a', density: 'x' }, lookup);
    if (!saved.ok) throw new Error(saved.message);
    const at = (definition: ThemeDefinition, mode: string, density: string) => derive(definition, { mode, density }, lookup).tokens['gap-2']?.value;
    expect(at(saved.definition, 'a', 'x')).toBe('40px');
    for (const [mode, density] of [['a', 'y'], ['b', 'x'], ['b', 'y']] as const) expect(at(saved.definition, mode, density)).toBe(at(own, mode, density));
  });
});
