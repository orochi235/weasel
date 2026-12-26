/** A nested provider's `resolved` against what its wrapper computes, for themes leaving tokens to the one around them. */
import './generated/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { __resetThemeSheet } from './apply/applyTheme';
import { defineTheme, weaselTheme, type Theme } from './model/theme';
import { resolveTheme } from './model/resolveTheme';
import type { AxisChoice } from './model/axes';
import { ThemeProvider, useTheme, type ThemeContextValue } from './react';

afterEach(() => {
  cleanup();
  __resetThemeSheet();
});

const outerTheme = defineTheme({ name: 'outer', extends: weaselTheme, pins: { 'probe-outer': '7px' } });

/** The inner record and wrapper, under an outer light provider. */
function nested(inner: Theme, selection: AxisChoice): { ctx: ThemeContextValue; wrapper: HTMLElement } {
  let ctx: ThemeContextValue | undefined;
  function Read() {
    ctx = useTheme();
    return <span data-probe />;
  }
  const { container } = render(
    <ThemeProvider theme={outerTheme} selection={{ mode: 'light' }}>
      <ThemeProvider theme={inner} selection={selection}><Read /></ThemeProvider>
    </ThemeProvider>,
  );
  return { ctx: ctx!, wrapper: container.querySelector('[data-probe]')!.parentElement! };
}

const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;

/** The pixel `css` paints, or undefined where it is no color: `tokens.css` and `resolveTheme` spell some colors apart. */
function pixel(css: string): number[] | undefined {
  if (!CSS.supports('color', css)) return undefined;
  // Over black and over white, so the alpha shows too, each pixel opaque, so rounding stays a step or two.
  return ['#000', '#fff'].flatMap((under) => {
    paint.fillStyle = under;
    paint.fillRect(0, 0, 1, 1);
    paint.fillStyle = css;
    paint.fillRect(0, 0, 1, 1);
    return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
  });
}

/** Whether two values paint the same color, a step or two of rounding apart at most. */
function sameColor(a: string, b: string): boolean {
  const [pa, pb] = [pixel(a), pixel(b)];
  return !!pa && !!pb && pa.every((c, i) => Math.abs(c - pb[i]!) <= 2);
}

/** Every token whose resolved value holds no `var()`, against the wrapper's computed value. */
function agree({ ctx, wrapper }: { ctx: ThemeContextValue; wrapper: HTMLElement }): number {
  const computed = getComputedStyle(wrapper);
  let compared = 0;
  for (const [name, value] of Object.entries(ctx.resolved as Record<string, string>)) {
    if (value.includes('var(')) continue;
    const actual = computed.getPropertyValue(name).trim().replace(/\s+/g, ' ');
    const expected = value.trim().replace(/\s+/g, ' ');
    if (actual !== expected && sameColor(actual, expected)) continue;
    expect(`${name}: ${actual}`).toBe(`${name}: ${expected}`);
    compared++;
  }
  return compared;
}

test('a partial theme with no axes reports the tokens its wrapper inherits from the outer provider', () => {
  const probe = nested(defineTheme({ name: 'inner', extends: null, pins: { 'probe-inner': '3px' } }), {});
  expect(agree(probe)).toBeGreaterThan(50);
  expect((probe.ctx.resolved as Record<string, string>)['--wzl-probe-outer']).toBe('7px');
  expect((probe.ctx.resolved as Record<string, string>)['--wzl-probe-inner']).toBe('3px');
});

test('a partial theme with a mode axis reports the built-in tokens its stamped mode declares again', () => {
  const inner = defineTheme({
    name: 'inner-mode',
    extends: null,
    axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
    pins: { 'probe-inner': '3px' },
  });
  const probe = nested(inner, { mode: 'dark' });
  expect(agree(probe)).toBeGreaterThan(50);
  // The outer is light; the wrapper's stamped mode takes the built-in dark surface.
  expect((probe.ctx.resolved as Record<string, string>)['--wzl-surface']).toBe(themeSurface('dark'));
});

function themeSurface(mode: string): string {
  return (resolveTheme(weaselTheme, { mode }) as Record<string, string>)['--wzl-surface']!;
}
