import { describe, expect, it } from 'vitest';
import type { ThemeDefinition } from '../model/definition';
import { THEME_SOURCES } from '../generated/themes';
import { defineTheme, type ThemeInput, weaselTheme } from '../model/theme';
import { BUILT_IN_PAIRINGS, gateFailures } from './themeGate';

const lookup = (name: string) => (name === 'weasel' ? THEME_SOURCES.weasel : undefined);

function failuresOf(pins: ThemeDefinition['pins']): string[] {
  const definition: ThemeDefinition = { name: 'probe', extends: 'weasel', pins };
  return gateFailures(defineTheme({ ...definition, extends: weaselTheme } as ThemeInput), definition, lookup, BUILT_IN_PAIRINGS);
}

describe('gateFailures', () => {
  it('passes the built-in theme on what it is already held to', () => {
    expect(failuresOf({})).toEqual([]);
  });

  it('names text that falls short of its ground, in the selection where it does', () => {
    const failures = failuresOf({ fg: { by: 'mode', light: { value: '#d0d0d0', type: 'color' } } });
    expect(failures.some((f) => /^mode=light,density=compact: fg on surface is 1\.\d\d:1, under 4\.5:1$/.test(f))).toBe(true);
    expect(failures.every((f) => f.startsWith('mode=light'))).toBe(true);
  });

  it('checks an emphasis step at its alpha over each ground, not the text it steps down from', () => {
    // #8a8a8a clears 4.5:1 on the dark surfaces as it stands and falls under it at the muted and subtle alphas.
    const failures = failuresOf({ fg: { by: 'mode', dark: { value: '#8a8a8a', type: 'color' } } });
    expect(failures.some((f) => f.includes(': fg on surface is'))).toBe(false);
    expect(failures.some((f) => f.includes(': fg-subtle on surface is'))).toBe(true);
  });

  it('refuses a paired token that is not a solid color', () => {
    const failures = failuresOf({ surface: { value: 'rgba(0, 0, 0, 0.5)', type: 'color' } });
    expect(failures).toContain('mode=dark,density=compact: surface is rgba(0, 0, 0, 0.5), not a solid color');
  });

  it('reports two ranks of the type ramp on one size', () => {
    const failures = failuresOf({ 'font-size-xs': { value: '{font-size-2xs}', type: 'dimension' } });
    expect(failures.some((f) => f.includes('the type ramp repeats a size'))).toBe(true);
  });

  it('measures an opaque color in any spelling, not only six-digit hex', () => {
    for (const value of ['#fff', 'rgb(255 255 255)', 'white']) {
      const failures = failuresOf({ fg: { by: 'mode', dark: { value, type: 'color' } } });
      expect(failures.some((f) => f.includes('not a solid color'))).toBe(false);
    }
    const dim = failuresOf({ fg: { by: 'mode', dark: { value: 'rgb(40 40 40)', type: 'color' } } });
    expect(dim.some((f) => /^mode=dark,density=compact: fg on surface is \d\.\d\d:1, under 4\.5:1$/.test(f))).toBe(true);
  });

  it('refuses an emphasis step whose alpha is not a number', () => {
    const failures = failuresOf({ 'fg-muted': { value: 'rgb(from currentColor r g b / .)', type: 'color' } });
    expect(failures).toContain('mode=dark,density=compact: fg-muted is rgb(from currentColor r g b / .), not an alpha step of the text color');
  });

  it('names a rank of the type ramp that is missing or not a px length', () => {
    const failures = failuresOf({ 'font-size-md': { value: '1rem', type: 'dimension' } });
    expect(failures).toContain('mode=dark,density=compact: font-size-md is 1rem, not a px length');
  });

  it('reads two spellings of one length as one size', () => {
    const failures = failuresOf({ 'font-size-xs': { value: '12px', type: 'dimension' }, 'font-size-sm': { value: '12.0px', type: 'dimension' } });
    expect(failures.some((f) => f.includes('the type ramp repeats a size'))).toBe(true);
  });

  it('reports a reference that cannot be followed once, where it fails, and still checks the other selections', () => {
    const failures = failuresOf({ fg: { by: 'mode', dark: { value: '{fg-dakr}', type: 'color' } } });
    const dark = failures.filter((f) => f.startsWith('mode=dark'));
    expect(dark.length).toBeGreaterThan(0);
    for (const density of new Set(dark.map((f) => f.slice(0, f.indexOf(':'))))) {
      expect(dark.filter((f) => f.startsWith(`${density}:`) && f.includes('fg-dakr'))).toHaveLength(1);
    }
    expect(failures.some((f) => f.startsWith('mode=light'))).toBe(false);
    const light = failuresOf({ fg: { by: 'mode', dark: { value: '{fg-dakr}', type: 'color' }, light: { value: '#d0d0d0', type: 'color' } } });
    expect(light.some((f) => /^mode=light,density=compact: fg on surface is 1\.\d\d:1, under 4\.5:1$/.test(f))).toBe(true);
  });

  it('follows a var() to the color, step or size it names at the same selection', () => {
    const failures = failuresOf({ fg: { value: 'var(--wzl-fg-on-accent)', type: 'color' } });
    expect(failures.some((f) => f.includes('fg is var(--wzl-fg-on-accent), not a solid color'))).toBe(false);
    const ramp = failuresOf({ 'font-size-xs': { value: 'var(--wzl-font-size-2xs)', type: 'dimension' } });
    expect(ramp.some((f) => f.includes('not a px length'))).toBe(false);
    expect(ramp.some((f) => f.includes('the type ramp repeats a size'))).toBe(true);
  });

  it('reports a var() that names nothing as that token\'s failure, with its text', () => {
    const failures = failuresOf({ fg: { value: 'var(--wzl-nope)', type: 'color' } });
    expect(failures.some((f) => f.startsWith('mode=dark,density=compact: fg is var(--wzl-nope), which cannot be followed'))).toBe(true);
    expect(failures.some((f) => f.includes('border-strong'))).toBe(false);
  });
});
