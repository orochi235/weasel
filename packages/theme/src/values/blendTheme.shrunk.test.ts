import { describe, expect, it } from 'vitest';
import { blendOwnTokens } from './blendTheme';
import type { Theme } from '../model/theme';

const theme = (axes: Theme['axes'], a: Theme['tokens'][string]): Theme => ({ name: 'x', extends: null, axes, tokens: { a } });
const dim = (value: string) => ({ type: 'dimension', value });

describe('blendTheme, infinite shares', () => {
  const t = theme({ mode: { default: 'dark', values: { dark: {}, light: {}, dim: {} } } }, { by: 'mode', dark: dim('0px'), light: dim('4px'), dim: dim('8px') });

  it('gives an infinite share the whole axis, and splits it equally among several', () => {
    expect(blendOwnTokens(t, { mode: { dark: Infinity, light: 5 } })).toEqual({ '--wzl-a': '0px' });
    expect(blendOwnTokens(t, { mode: { dark: Infinity, light: 5, dim: Infinity } })).toEqual({ '--wzl-a': '4px' });
  });
});
