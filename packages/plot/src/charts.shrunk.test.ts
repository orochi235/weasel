/** Counterexamples the chart property tests shrank to, kept as plain examples: each compiles to finite geometry. */
import { describe, expect, it } from 'vitest';
import { compileQuadrant } from './quadrant/compile';
import { compileRadar } from './radar/compile';
import { compileXyChart } from './xychart/compile';
import type { XyChartData } from './xychart/types';
import { compilePlot, type PlotData } from './plotData';
import { measure, nonFinite } from './pbt.fixture';
import { sankeyLayout } from './sankey/layout';
import { PLOT_THEME } from './theme';

const MAX = Number.MAX_VALUE;
const finite = (data: PlotData, size = { width: 0, height: 0 }): void => {
  const marks = compilePlot(data, size, PLOT_THEME, measure);
  expect(marks.flatMap((m) => nonFinite(m, m.key))).toEqual([]);
};

describe('charts, shrunk', () => {
  it('draws no quadrant point without a place, holds one to the unit square, and its radius to the plot', () => {
    finite({ kind: 'quadrant', points: [{ name: 'a', x: 0, y: Number.NaN }] });
    finite({ kind: 'quadrant', points: [{ name: 'a', x: 6.54389147653334e36, y: 0 }] }, { width: 96, height: 0 });
    finite({ kind: 'quadrant', points: [{ name: 'a', x: 0, y: 0, style: { radius: 3.4028235677973366e38 } }] });
    const { marks, layout } = compileQuadrant({ kind: 'quadrant', points: [{ name: 'a', x: 2, y: -1, style: { radius: -4 } }] }, { width: 400, height: 300 }, PLOT_THEME, measure);
    const point = marks.find((m) => m.key === 'point:0')!;
    expect(point.pose.x + point.pose.width / 2).toBe(layout.plot.x + layout.plot.width);
    expect(point.pose.y + point.pose.height / 2).toBe(layout.plot.y + layout.plot.height);
    expect(point.pose.width).toBe(10);
  });

  it('reads a fractional bit as the bit it falls in', () => {
    finite({ kind: 'packet', fields: [{ start: 0, end: 5e-324, label: 'a' }] });
  });

  it('draws no face for a journey step without a score', () => {
    const data: PlotData = { kind: 'journey', sections: [{ tasks: [{ name: 'a', score: Number.NaN, actors: [] }] }] };
    finite(data);
    const keys = compilePlot(data, { width: 600, height: 400 }, PLOT_THEME, measure).map((m) => m.key);
    expect(keys).toContain('task:label:0:0');
    expect(keys).not.toContain('task:0:0');
  });

  it('draws a radar value short of the center\'s at the center', () => {
    finite({ kind: 'radar', axes: [{ id: '' }, { id: 'a' }], curves: [{ id: 'a', values: [-1e308] }] });
  });

  it('draws a radar\'s rings when its values near the double range', () => {
    const axes = ['a', 'b', 'c'].map((id) => ({ id }));
    finite({ kind: 'radar', axes, curves: [{ id: 'a', values: [MAX] }], min: -9.508291938412844e288 });
    finite({ kind: 'radar', axes, curves: [{ id: 'a', values: [MAX] }], min: -MAX, graticule: 'polygon' });
  });

  it('lays out sankey flows whose sum is past the double range, and every node inside a narrow box', () => {
    finite({ kind: 'sankey', links: [{ source: 'a', target: 'a', value: 9.9792015476736e291 }, { source: 'a', target: 'a', value: MAX }] });
    const layout = sankeyLayout({ kind: 'sankey', links: [{ source: 'a', target: 'b', value: 0 }] }, { x: 0, y: 0, width: 1, height: 1 });
    // Two nodes and the ribbon between them share the box's width in thirds.
    expect(layout.nodes.map((n) => n.width)).toEqual([1 / 3, 1 / 3]);
    expect(layout.nodes[0]!.x).toBe(0);
    expect(layout.nodes[1]!.x + layout.nodes[1]!.width).toBe(1);
  });

  it('places an xychart\'s values when the axis spans past the double range', () => {
    finite({ kind: 'xychart', series: [{ kind: 'bar', values: [MAX, -5.000000000000001e298] }] });
    finite({ kind: 'xychart', series: [{ kind: 'bar', values: [9.9792015476736e291, -MAX] }] });
  });

  it('draws a gantt task whose end is past what a Date or a number holds', () => {
    finite({ kind: 'gantt', sections: [{ tasks: [{ name: 'a', start: { kind: 'after', ids: [] }, end: { kind: 'duration', amount: -3286171, unit: 'M' } }] }] });
    finite({ kind: 'gantt', sections: [{ tasks: [{ name: 'a', start: { kind: 'date', date: '1970-01-01' }, end: { kind: 'duration', amount: MAX, unit: 'm' } }] }] });
    finite({ kind: 'gantt', dateFormat: 'x', sections: [{ tasks: [{ name: 'a', start: { kind: 'date', date: `-${'9'.repeat(400)}` }, end: { kind: 'date', date: '0' } }] }] });
  });

  it('cuts data far past a fixed axis end to the plot area', () => {
    const data: XyChartData = { kind: 'xychart', y: { min: 0 }, series: [{ kind: 'line', values: [-7.240050144249653e36, 1] }, { kind: 'bar', values: [5, -3] }] };
    finite(data);
    const { marks, layout } = compileXyChart(data, { width: 600, height: 400 }, PLOT_THEME, measure);
    const bottom = layout.plot.y + layout.plot.height;
    expect(marks.find((m) => m.key === 'point:0:0')).toBeUndefined();
    expect(marks.find((m) => m.key === 'point:0:1')).toBeDefined();
    const line = marks.find((m) => m.key === 'line:0')!;
    expect(line.pose.y + line.pose.height).toBeCloseTo(bottom, 6);
    const bar = marks.find((m) => m.key === 'bar:1:1')!;
    expect(bar.pose.height).toBe(0);
    expect(bar.pose.y).toBe(bottom);
    const radar = compileRadar({ kind: 'radar', max: 1, axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: [{ id: 'k', values: [1e300, 1, 1] }] }, { width: 600, height: 400 }, PLOT_THEME, measure);
    expect(radar.marks.find((m) => m.key === 'point:0:0')).toBeUndefined();
    const { center, radius } = radar.layout.scale;
    for (const m of radar.marks.filter((mk) => mk.key.startsWith('curve:0'))) {
      for (const [x, y] of [[m.pose.x, m.pose.y], [m.pose.x + m.pose.width, m.pose.y + m.pose.height]] as const) {
        expect(Math.abs(x - center.x)).toBeLessThanOrEqual(radius[1] * 1.001);
        expect(Math.abs(y - center.y)).toBeLessThanOrEqual(radius[1] * 1.001);
      }
    }
  });

  it('lays an xychart\'s axes along its plot in a box too short for them', () => {
    for (const orientation of ['vertical', 'horizontal'] as const) {
      const { marks, layout } = compileXyChart({ kind: 'xychart', orientation, series: [{ kind: 'bar', values: [0] }] }, { width: 0, height: 0 }, PLOT_THEME, measure);
      const { plot } = layout;
      const along = orientation === 'vertical' ? [plot.y, plot.y + plot.height] : [plot.x, plot.x + plot.width];
      expect([...layout.value.range].sort((a, b) => a - b)).toEqual(along);
      const bar = marks.find((m) => m.key === 'bar:0:0')!.pose;
      expect(bar.y).toBeGreaterThanOrEqual(plot.y);
      expect(bar.y + bar.height).toBeLessThanOrEqual(plot.y + plot.height);
    }
  });
});
