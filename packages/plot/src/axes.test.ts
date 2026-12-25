import { describe, expect, it } from 'vitest';
import { axisMarks, axisRoom, axisTicks } from './axes';
import { fitLabels, insetRange } from './axisLabels';
import { compileXyChart } from './xychart/compile';
import type { XyChartData } from './xychart/types';
import { bandScale } from '@weasel-js/scale';
import { linearScale } from '@weasel-js/scale';
import { PLOT_THEME } from './theme';

const measure = (text: string) => ({ width: text.length * 10, height: 20 });
const theme = { ...PLOT_THEME, axis: '#axis', grid: '#grid', text: '#text' };

describe('axisMarks', () => {
  it('a left value axis: rule, ticks out to the left, right-aligned labels, grid across', () => {
    const scale = linearScale({ domain: [0, 100], range: [200, 0] });
    const marks = axisMarks({ scale, side: 'left', at: 50, gridTo: 300, theme, measure, key: 'y' });
    const byKey = new Map(marks.map((m) => [m.key, m]));
    expect(byKey.get('y:rule')!.pose).toEqual({ x: 50, y: 0, width: 0, height: 200 });
    expect(byKey.get('y:tick:0')!.pose).toEqual({ x: 45, y: 200, width: 5, height: 0 });
    const top = byKey.get('y:label:5')!;
    expect(top.data.text).toBe('100');
    expect(top.data.style?.align).toBe('right');
    expect(top.pose.x + top.pose.width).toBe(41);
    expect(byKey.get('y:grid:1')!.pose).toEqual({ x: 50, y: 160, width: 250, height: 0 });
    expect(byKey.get('y:grid:1')!.data.stroke?.paint.color).toBe('#grid');
    // Grid lines come first, so the rule and ticks draw over them.
    expect(marks[0]!.key).toBe('y:grid:0');
  });

  it('a bottom band axis: a label under each band center, and a title under the labels', () => {
    const scale = bandScale({ domain: ['a', 'b'], range: [0, 200], paddingInner: 0, paddingOuter: 0 });
    const marks = axisMarks({ scale, side: 'bottom', at: 100, title: 'Kind', theme, measure });
    const label = marks.find((m) => m.key === 'axis:bottom:label:1')!;
    expect(label.pose).toEqual({ x: 145, y: 109, width: 10, height: 20 });
    const title = marks.find((m) => m.key === 'axis:bottom:title')!;
    expect(title.pose.y).toBe(133);
    expect(title.data.text).toBe('Kind');
  });

  it('labels a denser tick count to its own step', () => {
    const scale = linearScale({ domain: [0, 1], range: [1000, 0] });
    const labels = axisMarks({ scale, side: 'left', at: 50, ticks: 20, theme, measure, key: 'y' })
      .filter((m) => m.key.startsWith('y:label:')).map((m) => m.data.text);
    expect(labels.slice(0, 4)).toEqual(['0', '0.05', '0.1', '0.15']);
  });

  it('labels with a format the scale was given in place of its own', () => {
    const scale = { ...linearScale({ domain: [0, 1], range: [200, 0] }), format: (v: number) => `${v * 100}%` };
    const labels = axisMarks({ scale, side: 'left', at: 50, theme, measure, key: 'y' })
      .filter((m) => m.key.startsWith('y:label:')).map((m) => m.data.text);
    expect(labels.slice(0, 2)).toEqual(['0%', '20%']);
  });

  it('writes every first, second, third, … label that stands apart from the next, and keeps every tick', () => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const scale = bandScale({ domain: months, range: [0, 376] });
    const marks = axisMarks({ scale, side: 'bottom', at: 0, theme, measure, key: 'x' });
    expect(marks.filter((m) => m.key.startsWith('x:tick:'))).toHaveLength(12);
    const labels = marks.filter((m) => m.key.startsWith('x:label:'));
    expect(labels.length).toBeLessThan(12);
    expect(labels[0]!.data.text).toBe('January');
    for (let i = 1; i < labels.length; i++) {
      expect(labels[i]!.pose.x).toBeGreaterThanOrEqual(labels[i - 1]!.pose.x + labels[i - 1]!.pose.width + 8 - 1e-9);
    }
    const tick = (key: string) => marks.find((m) => m.key === key.replace(':label:', ':tick:'))!.pose.x;
    for (const l of labels) expect(l.pose.x + l.pose.width / 2).toBeCloseTo(tick(l.key));
  });

  it('a vertical title turns', () => {
    const scale = linearScale({ domain: [0, 1], range: [100, 0] });
    const title = axisMarks({ scale, side: 'left', at: 60, title: 'Rate', theme, measure }).find((m) => m.key === 'axis:left:title')!;
    expect(title.pose.rotation).toBeCloseTo(-Math.PI / 2);
  });
});

describe('axisTicks', () => {
  it('places and writes each tick the scale asks for, with no side, theme or measure', () => {
    const scale = linearScale({ domain: [0, 100], range: [200, 0] });
    const ticks = axisTicks({ scale });
    expect(ticks[0]).toEqual({ value: 0, position: 200, label: '0' });
    expect(ticks.at(-1)).toEqual({ value: 100, position: 0, label: '100' });
    expect(ticks.map((t) => t.position)).toEqual(scale.ticks().map((v) => scale.position(v)));
  });

  it('writes a band axis\'s ticks at their centers, and a denser count to its own step', () => {
    const bands = bandScale({ domain: ['a', 'b'], range: [0, 200], paddingInner: 0, paddingOuter: 0 });
    expect(axisTicks({ scale: bands })).toEqual([{ value: 'a', position: 50, label: 'a' }, { value: 'b', position: 150, label: 'b' }]);
    const dense = axisTicks({ scale: linearScale({ domain: [0, 1], range: [0, 1] }), ticks: 20 });
    expect(dense.slice(0, 3).map((t) => t.label)).toEqual(['0', '0.05', '0.1']);
  });

  it('is what axisMarks draws: a label mark per tick, in order, with its text', () => {
    const scale = linearScale({ domain: [0, 1], range: [200, 0] });
    const labels = axisMarks({ scale, side: 'left', at: 50, theme, measure, key: 'y' })
      .filter((m) => m.key.startsWith('y:label:')).map((m) => m.data.text);
    expect(labels).toEqual(axisTicks({ scale }).map((t) => t.label));
  });
});

describe('axisRoom', () => {
  it('holds the ticks, the widest label and the title', () => {
    const scale = linearScale({ domain: [0, 1000], range: [0, 600] });
    expect(axisRoom({ scale, side: 'left', at: 0, theme, measure })).toBe(5 + 4 + 40);
    expect(axisRoom({ scale, side: 'bottom', at: 0, title: 'x', theme, measure })).toBe(5 + 4 + 20 + 24);
  });

  it('leaves no room for ticks and labels an axis with none does not draw', () => {
    const scale = bandScale({ domain: [], range: [0, 200] });
    expect(axisRoom({ scale, side: 'bottom', at: 0, theme, measure })).toBe(0);
    expect(axisRoom({ scale, side: 'bottom', at: 0, title: 'Kind', theme, measure })).toBe(4 + 20);
    const title = axisMarks({ scale, side: 'bottom', at: 100, title: 'Kind', theme, measure }).find((m) => m.key === 'axis:bottom:title')!;
    expect(title.pose.y).toBe(104);
  });
});

describe('an axis label no range keeps on the chart', () => {
  it('is not written, and the range is left uninset', () => {
    expect(fitLabels([{ at: 0.5, extent: 240 }], { from: 12, to: 108, min: 12, max: 108 })).toEqual({ kept: [], left: 12, right: 108 });
    expect(insetRange([{ at: 0, extent: 240 }], { from: 12, to: 108, min: 12, max: 108 }).right).toBeLessThanOrEqual(108);
    expect(fitLabels([{ at: 0, extent: 60 }, { at: 1, extent: 60 }], { from: 12, to: 108, min: 12, max: 108 }).kept).toEqual([0]);
  });

  it('an xychart with one very wide category name writes none of its names and keeps its plot inside', () => {
    const data: XyChartData = { kind: 'xychart', x: { kind: 'band', categories: ['A very long category name indeed, longer than the chart'] }, series: [{ kind: 'bar', values: [3] }] };
    const { marks, layout } = compileXyChart(data, { width: 120, height: 200 }, PLOT_THEME, measure);
    expect(layout.plot.x + layout.plot.width).toBeLessThanOrEqual(108 + 1e-9);
    expect(marks.filter((m) => m.key.startsWith('axis:category:label:'))).toEqual([]);
    expect(marks.filter((m) => m.key.startsWith('axis:category:tick:')).length).toBe(1);
  });
});
