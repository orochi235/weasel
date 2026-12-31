import { rampSteps, THEMES, weaselTheme } from '@weasel-js/theme';
import { getOwn } from '@weasel-js/registry';
import { describe, expect, it } from 'vitest';
import { CHART_PAD, chartTitle, withTitle } from './chartTitle';
import { PLOT_THEME, type PlotFont } from './theme';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });

describe('chartTitle', () => {
  it('draws no title and leaves no room for one that is only whitespace', () => {
    expect(chartTitle('   ', 400, PLOT_THEME, measure)).toEqual({ marks: [], top: CHART_PAD });
  });

  it('fits a title up to the boundary of a rounded measurement', () => {
    const rounded = (text: string, font: PlotFont) => ({ width: Math.ceil(text.length * font.fontSize), height: 14 });
    const theme = { ...PLOT_THEME, font: { ...PLOT_THEME.font, fontSize: 11 } };
    const [mark] = chartTitle('1234567890', 2 * CHART_PAD + 100.5, theme, rounded).marks;
    expect(mark!.data.style?.fontSize).toBeCloseTo(10);
    expect(mark!.pose.width).toBe(100);
  });

  it('draws a title and starts the chart below it', () => {
    const { marks, top } = chartTitle('Sales', 400, PLOT_THEME, measure);
    expect(marks.map((m) => m.data.text)).toEqual(['Sales']);
    expect(top).toBeGreaterThan(CHART_PAD);
  });

  it('measures its bold title bold, as it paints it', () => {
    const weighted = (text: string, font: PlotFont) => ({ width: text.length * ((font.fontWeight ?? 400) >= 700 ? 9 : 7), height: 14 });
    const [mark] = chartTitle('Sales', 400, PLOT_THEME, weighted).marks;
    expect(mark!.data.style?.fontWeight).toBe(700);
    expect(mark!.pose.width).toBe(45);
  });

  it('sets a title too wide for its box smaller until it fits, whole, and starts the chart below it', () => {
    const sized = (text: string, font: PlotFont) => ({ width: Math.ceil(text.length * font.fontSize * 0.6), height: Math.ceil(font.fontSize * 1.2) });
    const text = 'Quarterly revenue by region and channel';
    const { marks: [mark], top } = chartTitle(text, 240, PLOT_THEME, sized);
    expect(mark!.data.text).toBe(text);
    expect(mark!.pose.width).toBeLessThanOrEqual(240 - 2 * CHART_PAD);
    expect(mark!.pose.x).toBeGreaterThanOrEqual(CHART_PAD);
    expect(mark!.data.style?.fontSize).toBeLessThan(PLOT_THEME.font.fontSize);
    expect(top).toBe(CHART_PAD + mark!.pose.height + 8);
    const narrow = chartTitle(text, 10, PLOT_THEME, sized).marks[0]!.data.style?.fontSize;
    expect(narrow).toBe(1);
  });
});

describe('withTitle', () => {
  it('takes only data whose title may be left out, since clearing it drops the title', () => {
    expect(withTitle({ kind: 'pie', title: 'Sales' } as { kind: string; title?: string }, ' ')).toEqual({ kind: 'pie' });
    // @ts-expect-error a required title would be removed by clearing it
    withTitle({ title: 'Sales', id: 1 }, '');
  });

  it('takes only data whose title may be any string, since setting it writes the text as typed', () => {
    // @ts-expect-error a title narrowed to some strings would be set to another
    withTitle({ id: 'a' } as { id: string; title?: 'Sales' | 'Costs' }, 'Revenue');
    // @ts-expect-error a title that must be absent would be set
    withTitle({ id: 'a' } as { id: string; title?: never }, 'Revenue');
    expect(withTitle({ id: 'a' } as { id: string; title?: string }, 'Revenue')).toEqual({ id: 'a', title: 'Revenue' });
  });

  it('drops an empty title when cleared, rather than keeping it as it was', () => {
    expect(withTitle({ kind: 'pie', title: '' } as { kind: string; title?: string }, '  ')).toEqual({ kind: 'pie' });
  });
});

it('takes default series colors in the theme’s declared swatch order', () => {
  const tokens = THEMES.weasel.selections['mode=dark,density=comfortable'];
  expect(PLOT_THEME.series).toEqual(rampSteps(weaselTheme, 'swatch').map((step) => getOwn(tokens, `--wzl-swatch-${step}`)));
});
