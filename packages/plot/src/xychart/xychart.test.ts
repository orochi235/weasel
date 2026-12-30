import { describe, expect, it } from 'vitest';
import { PLOT_THEME, seriesColor } from '../theme';
import { compileXyChart, xyLength, xyScales, xyValueDomain } from './compile';
import { setXyValue, xyValueAt } from './edit';
import { handlesOf } from '../editing/editors';
import { xyEditor } from './editor';
import type { XyChartData } from './types';
import type { Scale } from '@weasel-js/scale';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 600, height: 400 };

const SALES: XyChartData = {
  kind: 'xychart',
  title: 'Sales',
  x: { kind: 'band', categories: ['jan', 'feb', 'mar'] },
  y: { title: 'Revenue', min: 0, max: 100 },
  series: [
    { kind: 'bar', values: [20, 50, 80] },
    { kind: 'line', values: [10, 60, 40] },
  ],
};

const byKey = (data: XyChartData) => {
  const { marks, layout } = compileXyChart(data, SIZE, PLOT_THEME, measure);
  return { layout, marks, get: (key: string) => marks.find((m) => m.key === key) };
};

describe('compileXyChart', () => {
  it('draws a bar per value from the baseline, keeping series, index and value', () => {
    const { layout, get } = byKey(SALES);
    const bar = get('bar:0:1')!;
    expect(bar.data.plotMark).toEqual({ kind: 'bar', datum: { series: 0, index: 1, value: 50, category: 'feb' } });
    expect(bar.pose.y + bar.pose.height).toBeCloseTo(layout.value.position(0));
    expect(bar.pose.y).toBeCloseTo(layout.value.position(50));
    expect(bar.pose.x + bar.pose.width / 2).toBeCloseTo(layout.slots[1]!);
    expect(bar.data.fill?.paint.color).toBe(seriesColor(PLOT_THEME, 0));
  });

  it('draws a line through the line series and a point on each value', () => {
    const { layout, get } = byKey(SALES);
    expect(get('line:1')!.data.stroke?.paint.color).toBe(seriesColor(PLOT_THEME, 1));
    const point = get('point:1:2')!;
    expect(point.pose.y + point.pose.height / 2).toBeCloseTo(layout.value.position(40));
    expect(point.data.plotMark.datum).toMatchObject({ series: 1, index: 2, value: 40 });
  });

  it('lays the plot area out inside the title and the axes', () => {
    const { layout, get } = byKey(SALES);
    const title = get('title')!;
    expect(title.data.text).toBe('Sales');
    expect(layout.plot.y).toBeGreaterThan(title.pose.y + title.pose.height);
    expect(layout.value.domain).toEqual([0, 100]);
    expect(get('axis:value:label:5')!.data.text).toBe('100');
    expect(get('axis:category:label:2')!.data.text).toBe('mar');
    expect(get('axis:value:title')!.data.text).toBe('Revenue');
    expect(layout.plot.x + layout.plot.width).toBe(SIZE.width - 12);
  });

  it('keeps the labels along x apart and on the chart, insetting the plot for a long label at either end', () => {
    const categories = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'September forecast'];
    const data: XyChartData = { kind: 'xychart', x: { kind: 'band', categories }, series: [{ kind: 'bar', values: [1, 2, 3, 4, 5, 6, 7, 8] }] };
    for (const orientation of ['vertical', 'horizontal'] as const) {
      const size = { width: 320, height: 240 };
      const { marks } = compileXyChart({ ...data, orientation }, size, PLOT_THEME, measure);
      const along = marks.filter((m) => m.key.startsWith(orientation === 'vertical' ? 'axis:category:label:' : 'axis:value:label:'));
      expect(along.length).toBeGreaterThan(0);
      for (const label of along) {
        expect(label.pose.x).toBeGreaterThanOrEqual(12 - 1e-9);
        expect(label.pose.x + label.pose.width).toBeLessThanOrEqual(size.width - 12 + 1e-9);
      }
      for (let i = 1; i < along.length; i++) expect(along[i]!.pose.x).toBeGreaterThan(along[i - 1]!.pose.x + along[i - 1]!.pose.width);
    }
    // Wide enough to write every label: the plot gives up room on the right so the last one stays on the chart.
    const wide = compileXyChart(data, { width: 900, height: 400 }, PLOT_THEME, measure);
    const last = wide.marks.find((m) => m.key === 'axis:category:label:7')!;
    expect(last.pose.x + last.pose.width).toBeCloseTo(900 - 12);
    expect(wide.layout.plot.x + wide.layout.plot.width).toBeLessThan(900 - 12);
  });

  it('fits a missing value range to the values, zero included', () => {
    expect(xyValueDomain({ kind: 'xychart', series: [{ kind: 'bar', values: [3, 97] }] })).toEqual([0, 100]);
    expect(xyValueDomain({ kind: 'xychart', series: [{ kind: 'bar', values: [-12, 40] }] })).toEqual([-20, 40]);
    expect(xyValueDomain({ kind: 'xychart', y: { max: 10 }, series: [] })).toEqual([0, 10]);
    const long = Array.from({ length: 3_000_000 }, (_, i) => i % 50);
    expect(xyValueDomain({ kind: 'xychart', series: [{ kind: 'line', values: long }] })).toEqual([0, 50]);
  });

  it('numbers its bands when it has no categories, and spreads values over a range axis', () => {
    const numbered = byKey({ kind: 'xychart', series: [{ kind: 'bar', values: [1, 2] }] });
    expect(numbered.get('axis:category:label:1')!.data.text).toBe('2');
    const ranged = byKey({ kind: 'xychart', x: { kind: 'range', min: 0, max: 10 }, series: [{ kind: 'line', values: [1, 2, 3, 4] }] });
    const [a, b, c] = ranged.layout.slots;
    expect(b! - a!).toBeCloseTo(c! - b!);
    expect(ranged.get('axis:category:label:0')!.data.text).toBe('0');
  });

  it('widens a range axis whose ends are equal to a unit, so its ticks spread as its marks do', () => {
    const flat: XyChartData = { kind: 'xychart', x: { kind: 'range', min: 10, max: 10 }, series: [{ kind: 'bar', values: [1, 2, 3] }] };
    const category = xyScales(flat, [0, 1], [0, 300]).category as Scale<number>;
    expect(category.position(10)).toBe(0);
    expect(category.position(11)).toBe(300);
  });

  it('numbers the rows past the last category, and gives a repeated category a band of its own', () => {
    const short = byKey({ kind: 'xychart', x: { kind: 'band', categories: ['a', 'b'] }, series: [{ kind: 'bar', values: [1, 2, 3] }] });
    expect(short.get('bar:0:2')).toBeDefined();
    expect(short.get('axis:category:label:2')!.data.text).toBe('3');
    const twice = byKey({ kind: 'xychart', x: { kind: 'band', categories: ['a', 'a'] }, series: [{ kind: 'bar', values: [1, 2] }] });
    expect(twice.layout.slots[0]!).toBeLessThan(twice.layout.slots[1]!);
    expect(twice.get('axis:category:label:1')!.data.text).toBe('a');
  });

  it('runs categories down y and values along x when horizontal', () => {
    const { layout, get } = byKey({ ...SALES, orientation: 'horizontal' });
    const bar = get('bar:0:2')!;
    expect(bar.pose.x).toBeCloseTo(layout.value.position(0));
    expect(bar.pose.x + bar.pose.width).toBeCloseTo(layout.value.position(80));
    expect(layout.slots[0]!).toBeLessThan(layout.slots[2]!);
  });

  it('shares each band among its bar series', () => {
    const { get } = byKey({ ...SALES, series: [{ kind: 'bar', values: [1] }, { kind: 'bar', values: [2] }] });
    const [a, b] = [get('bar:0:0')!, get('bar:1:0')!];
    expect(b.pose.x).toBeCloseTo(a.pose.x + a.pose.width);
  });
});

describe('xychart edits', () => {
  it('setXyValue replaces one value and nothing else', () => {
    const next = setXyValue(SALES, 1, 2, 55);
    expect(next.series[1]!.values).toEqual([10, 60, 55]);
    expect(next.series[0]).toBe(SALES.series[0]);
    expect(SALES.series[1]!.values).toEqual([10, 60, 40]);
    expect(setXyValue(SALES, 0, 0, 20)).toBe(SALES);
    expect(() => setXyValue(SALES, 0, 9, 1)).toThrow(/holds no value 9/);
  });

  it('xyValueAt reads the value axis, rounded to a tenth of a tick', () => {
    const { layout } = byKey(SALES);
    expect(xyValueAt(layout.value, layout.value.position(42.3))).toBe(42);
    expect(xyValueAt(layout.value, layout.value.position(57.8))).toBe(58);
  });

  it('xyValueAt reaches a set end off the rounding grid exactly, on it or past it', () => {
    const odd: XyChartData = { ...SALES, y: { min: 0.07, max: 9.81 } };
    const { layout } = byKey(odd);
    for (const v of [9.81, 12]) expect(xyValueAt(layout.value, layout.value.position(v), odd.y)).toBe(9.81);
    for (const v of [0.07, -2]) expect(xyValueAt(layout.value, layout.value.position(v), odd.y)).toBe(0.07);
    // An end not set lets the value run past it.
    expect(xyValueAt(layout.value, layout.value.position(12), { min: 0.07 })).toBe(12);
  });
});

describe('xyScales', () => {
  it('maps the data over the ranges it is given, with no box: the ones compileXyChart lays in its plot', () => {
    const { layout } = byKey(SALES);
    const { plot } = layout;
    const scales = xyScales(SALES, [plot.y + plot.height, plot.y], [plot.x, plot.x + plot.width]);
    expect(scales.value.domain).toEqual(layout.value.domain);
    expect(scales.value.range).toEqual(layout.value.range);
    expect(scales.slots).toEqual(layout.slots);
    expect(scales.slotWidth).toBeCloseTo(layout.slotWidth);
  });

  it('lays each axis along any one-dimensional range, a depth axis included', () => {
    const scales = xyScales(SALES, [0, 1], [-5, 5]);
    const [lo, hi] = scales.value.domain;
    expect(scales.value.position(lo)).toBe(0);
    expect(scales.value.position(hi)).toBe(1);
    expect(scales.slots).toHaveLength(3);
    expect(scales.slots[0]!).toBeGreaterThan(-5);
    expect(scales.slots[2]!).toBeLessThan(5);
    expect(scales.slots[1]!).toBeCloseTo(0);
    expect((scales.category as { format(v: string): string }).format('0')).toBe('jan');
  });

  it('places a range axis\'s rows evenly across its range', () => {
    const scales = xyScales({ ...SALES, x: { kind: 'range', min: 0, max: 30 } }, [0, 1], [0, 300]);
    expect(scales.slots).toEqual([50, 150, 250]);
    expect(scales.category.position(15 as never)).toBe(150);
  });

  it('the editor puts a bar\'s handle on its value end when the bar runs down from the baseline', () => {
    for (const data of [
      { ...SALES, y: { min: 30, max: 100 } },
      { ...SALES, y: { min: 100, max: 0 } },
      { ...SALES, orientation: 'horizontal' as const, y: { min: 100, max: 0 } },
    ]) {
      const { layout, get } = byKey(data);
      const bar = get('bar:0:0')!;
      const handle = handlesOf(xyEditor.handle(data, { trait: bar.data.plotMark, pose: bar.pose }))[0]!;
      // 20 lies below the first chart's fixed 30, so its bar is cut at the plot's edge and its handle sits there.
      const [lo, hi] = [Math.min(...layout.value.range), Math.max(...layout.value.range)];
      const end = Math.min(hi, Math.max(lo, layout.value.position(20)));
      expect(data.orientation === 'horizontal' ? handle.at.x : handle.at.y).toBeCloseTo(end);
    }
  });

  it('preserves a value when the drag returns to the same value-axis pixel', () => {
    for (const orientation of ['vertical', 'horizontal'] as const) {
      for (const [min, max, original] of [[0, 10, 1.23], [10, 0, 1.23], [0, 10, 12]] as const) {
        const data: XyChartData = { kind: 'xychart', orientation, y: { min, max }, series: [{ kind: 'bar', values: [original] }] };
        const { layout, marks } = compileXyChart(data, SIZE, PLOT_THEME, measure);
        const trait = marks.find((m) => m.key === 'bar:0:0')!.data.plotMark;
        const drag = xyEditor.drag(data, trait, SIZE, PLOT_THEME, measure)!;
        const position = layout.value.position(Math.min(original, 10));
        const at = (valuePixel: number) => orientation === 'vertical' ? { x: 42, y: valuePixel } : { x: valuePixel, y: 42 };
        expect(drag(at(layout.value.position(6)))).not.toBe(data);
        expect(drag(at(position))).toBe(data);
      }
    }
  });

  it('a drag holds a value inside a set value-axis end, and past a fitted one lets it grow', () => {
    const { layout, get } = byKey(SALES);
    const bar = get('bar:0:2')!;
    const drag = xyEditor.drag(SALES, bar.data.plotMark, SIZE, PLOT_THEME, measure)!;
    expect(drag({ x: 0, y: layout.value.position(130) }).series[0]!.values[2]).toBe(100);
    expect(drag({ x: 0, y: layout.value.position(-30) }).series[0]!.values[2]).toBe(0);
    const open: XyChartData = { ...SALES, y: { min: 0 } };
    const fitted = byKey(open);
    const grow = xyEditor.drag(open, fitted.get('bar:0:2')!.data.plotMark, SIZE, PLOT_THEME, measure)!;
    expect(grow({ x: 0, y: fitted.layout.value.position(130) }).series[0]!.values[2]).toBe(130);
    expect(grow({ x: 0, y: fitted.layout.value.position(-30) }).series[0]!.values[2]).toBe(0);
  });

  it('a held preview draws a point past a fitted value end on that end, and hides one past a set end', () => {
    const line: XyChartData = { kind: 'xychart', series: [{ kind: 'line', values: [10, 60, 40] }] };
    const held = { domain: [0, 60] as const };
    const pointOf = (data: XyChartData, hold?: { domain: readonly [number, number] }) => {
      const { marks, layout } = compileXyChart(data, SIZE, PLOT_THEME, measure, hold);
      return { layout, point: marks.find((m) => m.key === 'point:0:1') };
    };
    // Mid-drag past the fitted top: the point stays, on the held end, its datum still the proposed value.
    const preview = pointOf(setXyValue(line, 0, 1, 90), held);
    expect(preview.point!.pose.y + preview.point!.pose.height / 2).toBeCloseTo(preview.layout.value.position(60));
    expect(preview.point!.data.plotMark.datum).toMatchObject({ value: 90 });
    // Past the fitted bottom too.
    const below = pointOf(setXyValue(line, 0, 1, -20), held);
    expect(below.point!.pose.y + below.point!.pose.height / 2).toBeCloseTo(below.layout.value.position(0));
    // The commit refits the axis and draws the point where it is.
    const commit = pointOf(setXyValue(line, 0, 1, 90));
    expect(commit.point!.pose.y + commit.point!.pose.height / 2).toBeCloseTo(commit.layout.value.position(90));
    // Past a set end the point is hidden, held or not.
    const capped: XyChartData = { ...line, y: { max: 60 } };
    expect(pointOf(setXyValue(capped, 0, 1, 90), held).point).toBeUndefined();
    expect(pointOf(setXyValue(capped, 0, 1, 90)).point).toBeUndefined();
  });

  it('the editor puts a handle on a bar\'s end and on each point, and a drag proposes the value under the pointer', () => {
    const { layout, get } = byKey(SALES);
    const bar = get('bar:0:1')!;
    const handle = handlesOf(xyEditor.handle(SALES, { trait: bar.data.plotMark, pose: bar.pose }))[0]!;
    expect(handle.at.y).toBeCloseTo(bar.pose.y);
    expect(handle.cursor).toBe('ns-resize');
    expect(xyEditor.handle(SALES, { trait: get('line:1')!.data.plotMark, pose: get('line:1')!.pose })).toBeNull();
    const drag = xyEditor.drag(SALES, bar.data.plotMark, SIZE, PLOT_THEME, measure)!;
    expect(drag({ x: handle.at.x, y: layout.value.position(70) }).series[0]!.values).toEqual([20, 70, 80]);
  });

  it('counts the longest of a million series without overflowing the call stack', () => {
    const series = Array.from({ length: 1_000_000 }, (_, i) => ({ kind: 'line' as const, values: i === 3 ? [1, 2, 3] : [] }));
    expect(xyLength({ kind: 'xychart', series })).toBe(3);
  });
});

describe('xyValueDomain with one end set', () => {
  const at = (y: XyChartData['y']): XyChartData => ({ kind: 'xychart', ...(y ? { y } : {}), series: [{ kind: 'bar', values: [1, 3, 5] }] });

  it('fits the other end beyond the set one, so the axis never flips', () => {
    expect(xyValueDomain(at({ min: 10 }))).toEqual([10, 11]);
    expect(xyValueDomain(at({ max: -3 }))).toEqual([-4, -3]);
    expect(xyValueDomain(at({ min: 2 }))).toEqual([2, 5]);
  });

  it('keeps a reversed domain both of whose ends are set', () => {
    expect(xyValueDomain(at({ min: 10, max: 0 }))).toEqual([10, 0]);
  });
});

describe('bar slots', () => {
  it('gives a series listed twice a slot each', () => {
    const s = { kind: 'bar', values: [1, 2] } as const;
    const { get } = byKey({ kind: 'xychart', series: [s, s] });
    expect(get('bar:1:0')!.pose.x).toBeGreaterThan(get('bar:0:0')!.pose.x);
  });
});
