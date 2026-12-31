import { describe, expect, it } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import { PATH_L, PATH_M } from '@weasel-js/geom';
import { PLOT_THEME } from '../theme';
import { compileTimeline } from '../timeline/compile';
import { timelineSchema } from '../timeline/schema';
import { compileRadar } from '../radar/compile';
import { radarValueAt } from '../radar/edit';
import { compileSankey } from '../sankey/compile';
import { snapToDomain } from '../valueSnap';
import { compileXyChart } from './compile';
import { xyRows } from './edit';
import { xyLineRuns } from './geometry';
import type { XyChartData } from './types';
import { xySchema } from './schema';
import { insertXyRow, setXyValueBound } from './structure';
import { xySummary } from './summary';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const size = { width: 360, height: 160 };

it('keeps a snapped value outside either open end in either domain order', () => {
  for (const domain of [[-9.81, 9.81], [9.81, -9.81]] as const) {
    const open = { lo: false, hi: false };
    expect(snapToDomain(9.82, domain, 0.2, open)).toBe(10);
    expect(snapToDomain(-9.82, domain, 0.2, open)).toBe(-10);
    expect(snapToDomain(9.81, domain, 0.2, open)).toBe(9.8);
    expect(snapToDomain(12, domain, 0.2, open)).toBe(12);
  }
});

it('reserves a header row only for sections with periods', () => {
  const section = { periods: [{ label: 'First', events: [] }] };
  const compile = (sections: Parameters<typeof compileTimeline>[0]['sections']) =>
    compileTimeline({ kind: 'timeline', sections }, size, PLOT_THEME, measure).marks.find((mark) => mark.key === 'period:0:box')?.pose;
  expect(compile([{ name: 'Empty', periods: [] }, section])).toEqual(compile([section]));
});

it('keeps narrow timeline boxes centered within their columns', () => {
  const sections = Array.from({ length: 90 }, () => ({ name: 'Phase', periods: [{ label: 'First', events: ['Start'] }] }));
  const { marks, layout } = compileTimeline({ kind: 'timeline', sections }, size, PLOT_THEME, measure);
  for (const key of ['section:0:header', 'period:0:box', 'event:0:0:box']) {
    const { x, width } = marks.find((mark) => mark.key === key)!.pose;
    expect(width).toBeLessThan(layout.columnWidth);
    expect(x + width / 2).toBeCloseTo(layout.slots[0]!);
  }
});

it('removes a timeline event when cleared in the table', () => {
  const data = { kind: 'timeline' as const, sections: [{ periods: [{ label: 'First', events: ['Start', 'End'] }] }] };
  const events = timelineSchema.tables[0]!.children![0]!.children![0]!;
  expect(events.columns(data, [0, 0])[0]!.set(data, [0, 0], 0, '').sections[0]!.periods[0]!.events).toEqual(['End']);
});

it('stops a radar drag at an explicit rim between grid steps', () => {
  const { layout } = compileRadar({ kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: [], max: 9.99 }, size, PLOT_THEME, measure);
  expect(radarValueAt(layout, 0, layout.scale.point(0, 20))).toBe(9.99);
});

it('shows absent and padded XY cells as blank and preserves zero', () => {
  const data = { kind: 'xychart' as const, series: [{ kind: 'line' as const, values: [0, NaN] }, { kind: 'bar' as const, values: [1, 2, 3] }] };
  const column = xySchema.tables[0]!.columns(data, [])[1]!;
  expect([0, 1, 2].map((row) => column.get(data, [], row))).toEqual([0, undefined, undefined]);
});

it('clears an XY cell back to missing, so a line breaks there again', () => {
  const data = { kind: 'xychart' as const, series: [{ kind: 'line' as const, values: [1, NaN, 3] }, { kind: 'bar' as const, values: [1, 2, 3, 4] }] };
  const column = xySchema.tables[0]!.columns(data, [])[1]!;
  expect(column.optional).toBe(true);
  const runs = (d: XyChartData) => [...xyLineRuns(d.series[0]!.values, compileXyChart(d, size, PLOT_THEME, measure).layout)].length;
  const filled = column.set(data, [], 1, 2);
  expect(runs(filled)).toBe(1);
  const cleared = column.set(filled, [], 1, undefined);
  expect(cleared.series[0]!.values).toEqual([1, NaN, 3]);
  expect(runs(cleared)).toBe(2);
  // The last cell clears without the row going away.
  const last = column.set(data, [], 2, undefined);
  expect(last.series[0]!.values).toEqual([1, NaN, NaN]);
  expect(xyRows(last)).toBe(4);
  // An already blank cell, inside the series or past its end, hands the data back as it was.
  expect(column.set(data, [], 1, undefined)).toBe(data);
  expect(column.set(data, [], 3, undefined)).toBe(data);
  expect(column.set(data, [], 1, 'x')).toBe(data);
});

it('keeps the label of a row inserted into numbered categories', () => {
  const data = { kind: 'xychart' as const, series: [{ kind: 'line' as const, values: [1, 2] }] };
  expect(insertXyRow(data, 1, 'April').x).toEqual({ kind: 'band', categories: ['1', 'April', '2'] });
});

it('refuses a row label on a range axis, and inserts a row with none', () => {
  const data = { kind: 'xychart' as const, x: { kind: 'range' as const, min: 0, max: 10 }, series: [{ kind: 'line' as const, values: [1, 2] }] };
  expect(() => insertXyRow(data, 1, 'April')).toThrow(/range, not categories/);
  const grown = insertXyRow(data, 1);
  expect(grown.x).toEqual(data.x);
  expect(grown.series[0]!.values).toEqual([1, 0, 2]);
});

it('refuses an edit that makes both explicit XY bounds equal', () => {
  const data = { kind: 'xychart' as const, y: { min: 10 }, series: [] };
  expect(() => setXyValueBound(data, 'max', 10)).toThrow(RangeError);
});

it('fits event boxes inside a short timeline', () => {
  const sections = [{ name: 'Phase', periods: [{ label: 'First', events: ['A', 'B', 'C', 'D'] }] }];
  const { marks } = compileTimeline({ kind: 'timeline', sections }, size, PLOT_THEME, measure);
  const events = marks.filter((mark) => mark.key.startsWith('event:'));
  expect(events).toHaveLength(8);
  for (const { pose } of events) expect(pose.y + pose.height).toBeLessThanOrEqual(size.height);
});

it.each([
  ['endpoints', ['Long label', 'Other name'], [100], 154],
  ['parallel flows', ['A', 'B'], [100, 1, 2], 360],
] as const)('avoids overlapping Sankey %s text', (_, names, values, width) => {
  const links = values.map((value) => ({ source: names[0], target: names[1], value }));
  const { marks } = compileSankey({ kind: 'sankey', links }, { width, height: 300 }, PLOT_THEME, measure);
  const labels = marks.filter((mark) => mark.data.plotMark.kind === 'text');
  for (const [i, { pose: a }] of labels.entries()) {
    for (const { pose: b } of labels.slice(i + 1)) {
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
    }
  }
});

it('breaks a line at an interior missing row', () => {
  const { marks } = compileXyChart({ kind: 'xychart', series: [{ kind: 'line', values: [1, 2, NaN, 3, 4] }] }, size, PLOT_THEME, measure);
  expect(marks.filter((mark) => mark.key.startsWith('line:'))).toHaveLength(2);
});

it('keeps isolated and connected line samples visible at fitted ends of a held summary', () => {
  for (const orientation of ['vertical', 'horizontal'] as const) {
    for (const value of [-1, 11]) {
      const hold = { domain: [0, 10] as const };
      const data: XyChartData = { kind: 'xychart', orientation, series: [{ kind: 'line', values: [NaN, value, NaN] }] };
      expect(xySummary(data, size, PLOT_THEME, measure, 4, hold)).toHaveLength(2);
      const fixed = { ...data, y: value < 0 ? { min: 0 } : { max: 10 } };
      expect(xySummary(fixed, size, PLOT_THEME, measure, 4, hold)).toEqual([]);
      const connected: XyChartData = { ...data, series: [{ kind: 'line', values: [NaN, value, 5] }] };
      const result = xySummary(connected, size, PLOT_THEME, measure, 4, hold);
      expect(subpaths(result[1])).toHaveLength(2);
    }
  }
});

it('keeps summary bin geometry inside the category range', () => {
  const data = { kind: 'xychart' as const, series: [{ kind: 'bar' as const, values: [1, 2] }] };
  const { layout: { plot } } = compileXyChart(data, size, PLOT_THEME, measure);
  const [reach] = xySummary(data, size, PLOT_THEME, measure, 1000);
  if (reach?.kind !== 'path' || reach.path.kind !== 'polygon') throw new Error('Missing bar reach');
  const { coords, origin } = reach.path;
  const xs = Array.from(coords).filter((_, i) => i % 2 === 0).map((x) => x + (origin?.x ?? 0));
  expect(Math.min(...xs)).toBeCloseTo(plot.x);
  expect(Math.max(...xs)).toBeCloseTo(plot.x + plot.width);
});

it('draws a mean segment for a single populated summary bin', () => {
  const [ , mean] = xySummary({ kind: 'xychart', series: [{ kind: 'line', values: [1, 1, 1] }] }, size, PLOT_THEME, measure, 1000);
  expect(mean?.kind === 'path' && mean.path.kind === 'polygon' ? mean.path.commands.length : 0).toBeGreaterThan(1);
});

it('averages visible bar heights in a summary bin', () => {
  const data = { kind: 'xychart' as const, y: { min: 0, max: 10 }, series: [{ kind: 'bar' as const, values: [0, 100] }] };
  const { layout } = compileXyChart(data, size, PLOT_THEME, measure);
  const [, mean] = xySummary(data, size, PLOT_THEME, measure, 1000);
  if (mean?.kind !== 'path' || mean.path.kind !== 'polygon') throw new Error('Missing bar mean');
  const { coords, origin } = mean.path;
  const ys = Array.from(coords).filter((_, i) => i % 2 === 1).map((y) => y + (origin?.y ?? 0));
  expect(Math.min(...ys)).toBeCloseTo(layout.value.position(5));
});

it('includes clipped line segments whose samples lie outside the plot', () => {
  const data = { kind: 'xychart' as const, y: { min: 0, max: 10 }, series: [{ kind: 'line' as const, values: [-5, 15, -5] }] };
  expect(xySummary(data, size, PLOT_THEME, measure, 1000).length).toBeGreaterThan(0);
});

/** Each subpath of a summary path, as its points in the plot's coordinates. */
function subpaths(command: DrawCommand | undefined): [number, number][][] {
  if (command?.kind !== 'path' || command.path.kind !== 'polygon') throw new Error('Missing summary path');
  const { commands, coords, origin } = command.path;
  const out: [number, number][][] = [];
  let c = 0;
  for (const cmd of commands) {
    if (cmd === PATH_M) out.push([]);
    if (cmd === PATH_M || cmd === PATH_L) {
      out.at(-1)!.push([coords[c]! + (origin?.x ?? 0), coords[c + 1]! + (origin?.y ?? 0)]);
      c += 2;
    }
  }
  return out;
}

describe('a summarized line clipped to its plot', () => {
  const data: XyChartData = { kind: 'xychart', y: { min: 0, max: 10 }, series: [{ kind: 'line', values: [2, 20, 2] }] };
  const { layout } = compileXyChart(data, size, PLOT_THEME, measure);
  const [s0, s1, s2] = layout.slots as [number, number, number];
  // Where the full line leaves the plot going up, and comes back down into it.
  const gap = [s0 + (s1 - s0) * (8 / 18), s1 + (s2 - s1) * (10 / 18)] as const;

  it.each([
    ['in one bin', 1000],
    ['across adjacent bins', (s0 + s2) / 2],
  ])('draws %s nothing over the stretch where the line is outside it, and never joins its pieces', (_, bin) => {
    const [reach, mean, ...rest] = xySummary(data, size, PLOT_THEME, measure, bin);
    expect(rest).toEqual([]);
    for (const command of [reach, mean]) {
      const pieces = subpaths(command);
      expect(pieces).toHaveLength(2);
      for (const piece of pieces) {
        const xs = piece.map(([x]) => x);
        expect(Math.max(...xs) <= gap[0] + 1e-6 || Math.min(...xs) >= gap[1] - 1e-6).toBe(true);
      }
    }
    // Each piece's mean is its one sample's, not pulled up by where the plot's edge cuts it.
    for (const piece of subpaths(mean)) for (const [, y] of piece) expect(y).toBeCloseTo(layout.value.position(2));
  });

  it('averages only the samples in each bin, not where the line crosses between them', () => {
    const two: XyChartData = { kind: 'xychart', y: { min: -5, max: 15 }, series: [{ kind: 'line', values: [0, 10] }] };
    const placed = compileXyChart(two, size, PLOT_THEME, measure).layout;
    const [a, b] = placed.slots as [number, number];
    const [, mean] = xySummary(two, size, PLOT_THEME, measure, (a + b) / 2);
    const [piece, ...more] = subpaths(mean);
    expect(more).toEqual([]);
    expect(piece!.map(([, y]) => y)).toEqual([placed.value.position(0), placed.value.position(10)].map((y) => expect.closeTo(y, 6)));
  });

  it('keeps a bin a segment only crosses on the line, its mean from the line there', () => {
    const steep: XyChartData = { kind: 'xychart', y: { min: -1, max: 11 }, series: [{ kind: 'line', values: [0, 10] }] };
    const placed = compileXyChart(steep, size, PLOT_THEME, measure).layout;
    const [a, b] = placed.slots as [number, number];
    // Bins a tenth of the way apart: most hold no sample, only the line passing through.
    const [, mean] = xySummary(steep, size, PLOT_THEME, measure, (b - a) / 10);
    const [piece, ...more] = subpaths(mean);
    expect(more).toEqual([]);
    expect(piece!.length).toBeGreaterThan(8);
    // The end bins hold a sample each; every bin between holds only the line crossing it, so its mean sits on the line.
    for (const [x, y] of piece!.slice(1, -1)) expect(y).toBeCloseTo(placed.value.position(10 * (x - a) / (b - a)), 3);
  });
});

