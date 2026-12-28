import { THEME_SOURCES, TOKEN_MANIFEST, type ThemeDefinition } from '@weasel-js/theme';
import { describe, expect, it } from 'vitest';
import { liveScales, scalesFor, scaleValuesFor, unsavedScales } from './themeScales';
import { chainOf } from './trialTheme';

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const steps = weasel.scales?.['font-size']?.steps as readonly string[];
const tokens = steps.map((step) => `--wzl-font-size-${step}`);
// Persisted while the theme's scale had one step more than it has now.
const stale = { tokens, base: 14, rule: { kind: 'factors' as const, factors: [...steps.map(() => 1), 2] } };
const overrides = Object.fromEntries(tokens.map((name) => [name, '14px']));

describe('a scale edit whose factors no longer match the theme’s steps', () => {
  it('is not saved, generated or shown, rather than throwing', () => {
    expect(unsavedScales({ font: stale }, overrides)).toEqual([]);
    expect(scaleValuesFor('font', stale)).toBeUndefined();
    const shown = scalesFor(new Map(Object.entries(overrides)), overrides, { font: stale });
    expect(shown.font).not.toBe(stale);
    expect(shown.font?.rule.kind === 'factors' && shown.font.rule.factors).toHaveLength(steps.length);
  });
});

describe('scalesFor', () => {
  it('counts a step shown in another unit as the theme has it, not as that many px', () => {
    const stock = new Map(TOKEN_MANIFEST.map((t) => [t.name, t.defaultValue]));
    const ruled = scalesFor(stock, {}, {}).font!;
    const factors = ruled.rule.kind === 'factors' ? ruled.rule.factors : [];
    const at = factors.reduce((best, f, i) => (Math.abs(f - 1) < Math.abs(factors[best]! - 1) ? i : best), 0);
    expect(scalesFor(new Map([...stock, [tokens[at]!, '1rem']]), {}, {}).font).toEqual(ruled);
  });

  it('counts a zero as zero however it is written, with or without a unit', () => {
    const space = weasel.scales?.space?.steps as readonly string[];
    for (const zero of ['0', '0.0', '.0', '-0', '0e3', '0px']) {
      const shown = new Map(space.map((step, i) => [`--wzl-space-${step}`, i === 0 ? zero : `${i * 2}px`]));
      expect([zero, scalesFor(shown, {}, {}).space?.base]).toEqual([zero, 0]);
    }
  });

  it('shows the base and rule the theme defines, whatever a step is pinned or overridden to', () => {
    const font = weasel.scales?.['font-size'];
    const base = (weasel.seeds?.['ui-base'] as unknown as Record<string, number>).comfortable!;
    const defined = { tokens, base, rule: { kind: 'factors', factors: font?.factors } };
    const values = new Map([...scaleValuesFor('font', { tokens, base, rule: { kind: 'factors', factors: font?.factors as number[] } })!, ['--wzl-font-size-md', '20px'] as const]);
    const theme = { name: 'weasel', chain: chainOf(weasel, () => undefined), selection: { mode: 'dark', density: 'comfortable' } };
    expect(scalesFor(values, {}, {}, theme).font).toEqual(defined);
    expect(scalesFor(values, { '--wzl-font-size-md': '20px' }, {}, theme).font).toEqual(defined);
  });

  it('fits the rule to the steps of a theme with no definition, where they do not follow weasel’s', () => {
    const sizes = [9, 10, 11, 12, 16, 20];
    const values = new Map(tokens.map((name, i) => [name, `${sizes[i]}px`]));
    const shown = scalesFor(values, {}, {}, { name: 'other', chain: undefined, selection: {} }).font!;
    expect(shown.base).toBe(12);
    expect(scaleValuesFor('font', shown)).toEqual([...values]);
  });
});

describe('scalesFor under a theme whose definition does not settle a scale', () => {
  it('fits the rule to the steps shown, as under a theme with no definition', () => {
    const values = new Map([9, 10, 11, 12, 15, 18].map((px, i) => [tokens[i]!, `${px}px`]));
    // No density, so the base's seed is not known.
    const shown = scalesFor(values, {}, {}, { name: 'weasel', chain: chainOf(weasel, () => undefined), selection: { mode: 'dark' } }).font!;
    expect(scaleValuesFor('font', shown)).toEqual([...values]);
  });
});

describe('unsavedScales', () => {
  const factors = weasel.scales?.['font-size']?.factors as readonly number[];
  const edit = { tokens, base: 20, rule: { kind: 'factors' as const, factors: [...factors] } };

  it('leaves out a scale every step of which was edited by hand after it, since the trial shows none of it', () => {
    const byHand = Object.fromEntries(tokens.map((name) => [name, '99px']));
    expect(unsavedScales({ font: edit }, byHand)).toEqual([]);
  });

  it('leaves out a scale with an emptied step, which shows the theme’s value as a reset one does', () => {
    const generated = Object.fromEntries(scaleValuesFor('font', edit) ?? []);
    expect(unsavedScales({ font: edit }, { ...generated, [tokens[0]!]: '' })).toEqual([]);
    expect(liveScales({ font: edit }, Object.fromEntries(tokens.map((name) => [name, ''])))).toEqual({});
  });

  it('keeps a scale some step of which still holds what it generated', () => {
    const generated = Object.fromEntries(scaleValuesFor('font', edit) ?? []);
    const one = { ...generated, [tokens[0]!]: '99px' };
    expect(unsavedScales({ font: edit }, one).map((s) => s.tokens)).toEqual([tokens.slice(1)]);
  });
});
