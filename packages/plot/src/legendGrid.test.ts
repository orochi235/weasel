import { describe, expect, it } from 'vitest';
import { legendCellAt, legendGridFor } from './legendGrid';
import { compilePie } from './pie/compile';
import { compileRadar } from './radar/compile';
import { PLOT_THEME } from './theme';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 800, height: 180 };
const NAMES = Array.from({ length: 12 }, (_, k) => `Entry ${k}`);

describe('legendGridFor', () => {
  it('takes the fewest columns that keep every row within the height, filling each column top to bottom', () => {
    const grid = legendGridFor(12, 50, 14, 6, 90);
    expect(grid).toMatchObject({ columns: 3, rows: 4, width: 162, height: 74 });
    expect(legendCellAt(grid, 5)).toEqual({ x: 56, y: 20 });
    expect(legendGridFor(3, 50, 14, 6, 90)).toMatchObject({ columns: 1, rows: 3 });
    expect(legendGridFor(3, 50, 14, 6, 0)).toMatchObject({ columns: 3, rows: 1 });
    expect(legendGridFor(0, 50, 14, 6, 90)).toMatchObject({ columns: 0, width: 0, height: 0 });
    expect(legendGridFor(3, 50, 14, 6, Number.NaN)).toMatchObject({ columns: 1, rows: 3 });
  });

  it('keeps a tall pie or radar legend within the chart\'s height', () => {
    const pie = compilePie({ kind: 'pie', slices: NAMES.map((label) => ({ label, value: 1 })) }, SIZE, PLOT_THEME, measure).marks;
    const radar = compileRadar({
      kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: NAMES.map((id) => ({ id, values: [1, 2, 3] })),
    }, SIZE, PLOT_THEME, measure).marks;
    for (const [marks, prefix] of [[pie, 'legend:swatch:'], [radar, 'legend:']] as const) {
      const legend = marks.filter((m) => m.key.startsWith(prefix)).map((m) => m.pose);
      expect(legend.length).toBeGreaterThanOrEqual(12);
      for (const p of legend) {
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y + p.height).toBeLessThanOrEqual(SIZE.height);
      }
    }
  });
});
