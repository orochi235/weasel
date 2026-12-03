import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { describe, expect, it } from 'vitest';
import { scalesFor, scaleValuesFor, unsavedScales } from './themeScales';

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
