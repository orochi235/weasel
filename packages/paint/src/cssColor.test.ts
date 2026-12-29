import { afterEach, describe, expect, it, vi } from 'vitest';
import { parsesAsColor } from './cssColor';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parsesAsColor', () => {
  it('asks the browser when it can', () => {
    const supports = (value: string) => value === 'rebeccapurple';
    expect(parsesAsColor('rebeccapurple', supports)).toBe(true);
    expect(parsesAsColor('#fff', supports)).toBe(false);
  });

  it('falls back to a parser without CSS.supports', () => {
    for (const value of ['#fff', '#11223344', 'rgb(1 2 3)', 'hsl(10deg 50% 50% / 0.5)', 'oklch(0.5 0.1 200)', 'color-mix(in srgb, red, rgb(0 0 0))', 'transparent', 'Red', 'coral', 'RebeccaPurple', 'darkgray']) {
      expect(parsesAsColor(value, null), value).toBe(true);
    }
    for (const value of ['', '4px', '#ggg', 'var(--x)', 'bold', '1px solid red', 'rgb(0 0 0) } body { background: url(x)', 'rgb(0 0 0); color: hsl(0 0% 0%)', 'rgb(0 0 0) 0 2px rgb(1 1 1)', 'rgb(0,0,0) url(x)', 'rgb()', 'rgb(0 0 0']) {
      expect(parsesAsColor(value, null), value).toBe(false);
    }
  });

  it('without CSS.supports, takes a function parseColor reads only where it parses', () => {
    for (const value of ['rgb(nonsense)', 'hsl(1 2)', 'rgb( )', 'oklch(0.5 0.1)', 'rgba(1, 2, 3, 4, 5)', 'color(srgb x y z)', 'color(srgb 1 0)', 'color(SRGB-linear 1 0)']) {
      expect(parsesAsColor(value, null), value).toBe(false);
    }
    for (const value of ['rgb(from red r g b)', 'rgb(calc(1) 2 3)', 'lab(50% 20 30)', 'color(display-p3 1 0 0)', 'color(srgb 1 0 0)', 'color( srgb-linear 1 0 0 / 50%)']) {
      expect(parsesAsColor(value, null), value).toBe(true);
    }
  });

  it('without CSS.supports, holds every other color function to its own channels', () => {
    for (const value of [
      'hwb(red)', 'hwb(120 10%)', 'hwb(120, 10%, 20%)', 'hwb(10% 120deg 0%)', 'lab(50% 20)', 'lab(50 20 30deg)', 'lch(50% 30 10%)',
      'lch(50% 30 40 / x)', 'color(display-p3 1 0)', 'color(nowhere 1 0 0)', 'color(1 0 0)', 'color-mix(red, blue)',
      'color-mix(in srgb, red, bleu)', 'color-mix(in srgb, red)', 'color-mix(in nowhere, red, blue)', 'color-mix(in srgb, red 120%, blue)',
      'color-mix(in srgb, red 0%, blue 0%)', 'color-mix(in srgb, hwb(red), blue)', 'color-mix(in srgb longer hue, red, blue)',
    ]) {
      expect(parsesAsColor(value, null), value).toBe(false);
    }
    for (const value of [
      'hwb(120deg 10% 20%)', 'HWB(120 10 20 / 50%)', 'lab(50 -20 30 / none)', 'lch(none 30 0.5turn)', 'color(rec2020 10% 0 none / .5)',
      'color-mix(in oklch longer hue, red 20%, 30% #00f)', 'color-mix(in lab, color-mix(in srgb, red, blue) 0%, currentColor)',
      'color-mix(in srgb, rgb(from red r g b) calc(1% * 3), blue)', 'hwb(calc(1) 2 3)',
    ]) {
      expect(parsesAsColor(value, null), value).toBe(true);
    }
  });

  it('defaults to CSS.supports for color where the DOM has it', () => {
    const supports = vi.fn((property: string, value: string) => property === 'color' && value === 'papayawhip');
    vi.stubGlobal('CSS', { supports });
    expect(parsesAsColor('papayawhip')).toBe(true);
    expect(parsesAsColor('#abc')).toBe(false);
    expect(supports).toHaveBeenCalledWith('color', '#abc');
  });

  it('defaults to the parser where the DOM has no CSS.supports', () => {
    vi.stubGlobal('CSS', undefined);
    expect(parsesAsColor('#abc')).toBe(true);
    expect(parsesAsColor('12px')).toBe(false);
    vi.stubGlobal('CSS', {});
    expect(parsesAsColor('#abc')).toBe(true);
    expect(parsesAsColor('12px')).toBe(false);
  });

  it('does not take a CSS-wide keyword for a color, though every property supports one', () => {
    for (const word of ['inherit', 'initial', 'unset', 'revert', 'revert-layer', ' Inherit ']) {
      expect(parsesAsColor(word, () => true)).toBe(false);
    }
  });

  it('does not take a value holding a substitution function, in any case', () => {
    for (const v of ['var(--brand)', 'VAR(--brand)', 'rgb(VAR(--rgb))', 'env(x)', 'rgb(Attr(data-r) 0 0)', '--brand(1)']) {
      expect(parsesAsColor(v, () => true), v).toBe(false);
      expect(parsesAsColor(v, null), v).toBe(false);
    }
  });

  it('turns away brackets, braces, semicolons and deep nesting before asking the browser', () => {
    const asked = () => {
      throw new Error('asked the browser');
    };
    for (const v of ['['.repeat(20_000), 'rgb(0 0 0)]', 'red;', '{red}', `rgb${'('.repeat(17)}0${')'.repeat(17)}`]) {
      expect(parsesAsColor(v, asked)).toBe(false);
    }
    expect(parsesAsColor('rgb(from color-mix(in srgb, red, blue) r g b)', () => true)).toBe(true);
  });
});

it('reads CSS comments and identifier escapes before checking color tokens', () => {
  const literal = 'rgb(255 /* / , ; ) */ 0 0)';
  expect(parsesAsColor(literal, (value) => value === literal)).toBe(true);
  expect(parsesAsColor(literal, null)).toBe(true);
  expect(parsesAsColor(String.raw`v\61r(--accent)`, () => true)).toBe(false);
  expect(parsesAsColor(String.raw`r\65 d`, null)).toBe(true);
  for (const value of ['re/**/d', 'rgb/**/(0 0 0)', 'red /* open', String.raw`rgb\28 0 0 0)`]) {
    expect(parsesAsColor(value, null)).toBe(false);
  }
});

it('accepts system palette colors without a browser', () => {
  for (const value of ['CanvasText', 'AccentColor', 'SelectedItemText', 'WindowText']) {
    expect(parsesAsColor(value, null)).toBe(true);
  }
});

it('checks nested and relative color channels without a browser', () => {
  for (const value of [
    'rgb(calc(50%))', 'rgb(from red)', 'rgb(from nope r g b)', 'rgb(from red h g b)',
    'rgb(r g b)', 'rgb(calc(50%) 0 nope)', 'rgb(calc(1) 2 3 /)', 'rgb(calc() 1 2)',
    'rgb(calc(1) 2 3 / 1 / 1)', 'color(from red nowhere r g b)', 'hwb(calc(1), 2, 3)',
  ]) expect(parsesAsColor(value, null), value).toBe(false);
  for (const value of [
    'rgb(calc(50% / 2), 0, 0)', 'hsla(calc(120deg), 50%, 50%, calc(1 / 2))',
    'rgb(from color-mix(in srgb, red, blue) calc(r / 2) g b / alpha)',
    'color(from red xyz x y z / alpha)', 'oklch(from red l c h)',
  ]) expect(parsesAsColor(value, null), value).toBe(true);
});
