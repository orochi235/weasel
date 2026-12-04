import { describe, expect, it } from 'vitest';
import { CHART_PAD, chartTitle } from './chartTitle';
import { PLOT_THEME } from './theme';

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
});
