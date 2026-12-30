import { describe, expect, it } from 'vitest';
import { legendCellAt, legendGridFor } from './legendGrid';
import { compileJourney } from './journey/compile';
import { compilePie } from './pie/compile';
import { compileRadar } from './radar/compile';
import { PLOT_THEME } from './theme';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 800, height: 180 };
const NAMES = Array.from({ length: 12 }, (_, k) => `Entry ${k}`);

describe('legendGridFor', () => {
  it('takes the fewest columns that keep every row within the height, filling each column top to bottom', () => {
    const entry = { column: 50, row: 14, gap: 6 };
    const grid = legendGridFor(12, entry, { width: 400, height: 90 });
    expect(grid).toMatchObject({ columns: 3, rows: 4, width: 162, height: 74, scale: 1 });
    expect(legendCellAt(grid, 5)).toEqual({ x: 56, y: 20 });
    const uneven = legendGridFor(7, entry, { width: 162, height: 54 });
    expect(Array.from({ length: 7 }, (_, k) => legendCellAt(uneven, k))).toEqual([
      { x: 0, y: 0 }, { x: 0, y: 20 }, { x: 0, y: 40 },
      { x: 56, y: 0 }, { x: 56, y: 20 }, { x: 112, y: 0 }, { x: 112, y: 20 },
    ]);
    expect(legendGridFor(3, entry, { width: 400, height: 90 })).toMatchObject({ columns: 1, rows: 3 });
    expect(legendGridFor(3, entry, { width: 400, height: 0 })).toMatchObject({ columns: 0, width: 0, height: 0 });
    expect(legendGridFor(0, entry, { width: 400, height: 90 })).toMatchObject({ columns: 0, width: 0, height: 0 });
    expect(legendGridFor(3, entry, { width: 400, height: Number.NaN })).toMatchObject({ columns: 1, rows: 3 });
  });

  it('shrinks to the largest scale that fits both ways where no number of columns does', () => {
    const grid = legendGridFor(12, { column: 118, row: 14, gap: 6 }, { width: 87, height: 60 });
    expect(grid.scale).toBeLessThan(1);
    expect(grid.width).toBeLessThanOrEqual(87 + 1e-9);
    expect(grid.height).toBeLessThanOrEqual(60 + 1e-9);
    expect(Math.max(grid.width / 87, grid.height / 60)).toBeCloseTo(1);
  });

  it('keeps a wide journey, pie, or radar legend to a third of the chart, inside it', () => {
    const names = Array.from({ length: 12 }, (_, k) => `Participant ${k}`);
    const box = { width: 320, height: 180 };
    const journey = compileJourney({ kind: 'journey', sections: [{ tasks: [{ name: 'a', score: 3, actors: names }] }] }, box, PLOT_THEME, measure);
    expect(journey.layout.plot.width).toBeGreaterThan(box.width / 2);
    for (const marks of [
      journey.marks,
      compilePie({ kind: 'pie', slices: names.map((label) => ({ label, value: 1 })), showData: true }, box, PLOT_THEME, measure).marks,
      compileRadar({ kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: names.map((id) => ({ id, values: [1, 2, 3] })) }, box, PLOT_THEME, measure).marks,
    ]) {
      const legend = marks.filter((m) => m.key.startsWith('legend:')).map((m) => m.pose);
      expect(legend.length).toBeGreaterThanOrEqual(24);
      for (const p of legend) {
        expect(p.x).toBeGreaterThanOrEqual((box.width * 2) / 3 - 12);
        expect(p.x + p.width).toBeLessThanOrEqual(box.width - 12 + 1e-6);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y + p.height).toBeLessThanOrEqual(box.height);
      }
    }
  });

  it('gives every legend row the height of its tallest entry, so labels with line breaks do not overlap', () => {
    const lines = (text: string) => ({ width: Math.max(...text.split('\n').map((l) => l.length)) * 7, height: text.split('\n').length * 14 });
    const names = ['North\nAmerica', 'South\nAmerica', 'Europe'];
    const box = { width: 800, height: 400 };
    for (const [marks, label] of [
      [compilePie({ kind: 'pie', slices: names.map((l) => ({ label: l, value: 1 })), showData: true }, box, PLOT_THEME, lines).marks, 'legend:label:'],
      [compileJourney({ kind: 'journey', sections: [{ tasks: [{ name: 'a', score: 3, actors: names }] }] }, box, PLOT_THEME, lines).marks, 'legend:label:'],
      [compileRadar({ kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: names.map((id) => ({ id, values: [1, 2, 3] })) }, box, PLOT_THEME, lines).marks, ':label'],
    ] as const) {
      const boxes = marks.filter((m) => m.key.startsWith('legend:') && m.key.includes(label)).map((m) => m.pose).sort((a, b) => a.y - b.y);
      expect(boxes).toHaveLength(3);
      for (let k = 1; k < boxes.length; k++) expect(boxes[k]!.y).toBeGreaterThanOrEqual(boxes[k - 1]!.y + boxes[k - 1]!.height);
    }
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
