import { describe, expect, it } from 'vitest';
import { CHART_PAD, chartTitle } from './chartTitle';
import { PLOT_THEME, type PlotFont } from './theme';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });

describe('chartTitle', () => {
  it('draws no title and leaves no room for one that is only whitespace', () => {
    expect(chartTitle('   ', 400, PLOT_THEME, measure)).toEqual({ marks: [], top: CHART_PAD });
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
});
