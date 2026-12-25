import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLOT_THEME } from '../theme';
import { fitGanttAxis } from './axis';
import { compileGantt } from './compile';
import { ganttSnapFor } from './dates';
import { ganttEditor } from './editor';
import type { GanttData, GanttTask } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const at = (date: string) => Date.parse(`${date}T00:00:00Z`);
const day = (name: string, date: string, days = 1, tags?: GanttTask['tags']): GanttTask => ({
  name, start: { kind: 'date', date }, end: { kind: 'duration', amount: days, unit: 'd' }, ...(tags ? { tags } : {}),
});
const chart = (tasks: GanttTask[], extra: Partial<GanttData> = {}): GanttData => ({
  kind: 'gantt', dateFormat: 'YYYY-MM-DD', sections: [{ tasks }], ...extra,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(at('2026-01-07'));
});
afterEach(() => vi.useRealTimers());

describe('compileGantt at scale', () => {
  it('compiles a schedule of 250,000 tasks, past what one call takes as arguments', () => {
    const tasks: GanttTask[] = Array.from({ length: 250_000 }, (_, i) => ({
      name: `t${i}`, start: i === 0 ? { kind: 'date', date: '2026-01-05' } : { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' },
    }));
    const { marks } = compileGantt(chart(tasks), { width: 800, height: 400 }, PLOT_THEME, measure);
    expect(marks.filter((m) => m.key.startsWith('task:')).length).toBe(500_000);
  });
});

describe('the today marker', () => {
  const today = (todayMarker: string) =>
    compileGantt(chart([day('A', '2026-01-05', 5)], { todayMarker }), { width: 800, height: 400 }, PLOT_THEME, measure)
      .marks.find((m) => m.key === 'today')!.data.stroke;

  it('takes a stroke-width of zero as written', () => {
    expect(today('stroke-width:0')!.width).toBe(0);
    expect(today('stroke-width:0px')!.width).toBe(0);
    expect(today('stroke-width:-1')!.width).toBe(2);
  });

  it('takes opacity and stroke-opacity, as numbers or percentages', () => {
    expect(today('stroke:#0f0,stroke-width:5px,opacity:0.5')).toMatchObject({ paint: { color: '#0f0', opacity: 0.5 }, width: 5 });
    expect(today('stroke-opacity:50%;opacity:0.5')!.paint.opacity).toBeCloseTo(0.25);
    expect(today('opacity:2')!.paint.opacity).toBe(1);
    expect(today('opacity:lots')!.paint.opacity).toBeUndefined();
    expect(today('stroke:#0f0')!.paint.opacity).toBeUndefined();
  });

  it('takes stroke-dasharray, a list of lengths an odd count of which repeats', () => {
    expect(today('stroke:#0f0;stroke-dasharray:4 2;opacity:0.5')).toMatchObject({ paint: { color: '#0f0', opacity: 0.5 }, dash: [4, 2] });
    expect(today('stroke-dasharray:4px 2px 1px')!.dash).toEqual([4, 2, 1, 4, 2, 1]);
    // A comma parts declarations, so this dashes 4 on and 4 off.
    expect(today('stroke-dasharray:4,2')!.dash).toEqual([4, 4]);
    for (const solid of ['none', '0 0', '4 -2', '4 x', '']) expect(today(`stroke-dasharray:${solid}`)!.dash).toBeUndefined();
  });
});

describe('the gantt layout', () => {
  const inChart = (data: GanttData, width: number) => {
    const { marks, layout } = compileGantt(data, { width, height: 300 }, PLOT_THEME, measure);
    const outside = marks.filter((m) => m.pose.x < -0.5 || m.pose.x + m.pose.width > width + 0.5).map((m) => m.key);
    return { marks, layout, outside };
  };

  it('keeps half the width for the timeline however wide a section heading is', () => {
    const data: GanttData = { kind: 'gantt', dateFormat: 'YYYY-MM-DD', sections: [{ name: 'x'.repeat(50), tasks: [day('A', '2026-01-05', 5)] }] };
    const { layout, outside } = inChart(data, 300);
    expect(layout.plot.x).toBeLessThanOrEqual(12 + (300 - 24) / 2);
    expect(layout.plot.x + layout.plot.width).toBeLessThanOrEqual(300);
    expect(outside.filter((k) => !k.startsWith('section:') && !k.startsWith('axis:time:label'))).toEqual([]);
  });

  it('takes no width for the name of a section with no tasks, which it does not draw', () => {
    const data: GanttData = { kind: 'gantt', dateFormat: 'YYYY-MM-DD', sections: [{ name: 'x'.repeat(50), tasks: [] }, { tasks: [day('A', '2026-01-05', 5)] }] };
    const { layout, marks } = inChart(data, 300);
    expect(layout.plot).toEqual(inChart({ ...data, sections: [data.sections[1]!] }, 300).layout.plot);
    expect(marks.find((m) => m.key === 'section:0:label')).toBeUndefined();
  });

  it('ticks only as often as the axis labels fit, and keeps the labels at either end on the chart', () => {
    const week = [day('A', '2026-01-05', 3), day('B', '2026-01-08', 4)];
    const weeks = [day('A', '2026-01-05', 20)];
    for (const extra of [{ axisFormat: '%A, %B %d' }, {}, { sections: [{ name: 'Plan', tasks: week }] }, { sections: [{ tasks: weeks }] }]) {
      for (const width of [300, 500, 800]) {
        const { marks, outside } = inChart(chart(week, extra), width);
        const labels = marks.filter((m) => m.key.startsWith('axis:time:label:')).sort((a, b) => a.pose.x - b.pose.x);
        expect(labels.length).toBeGreaterThan(0);
        expect(outside.filter((k) => k.startsWith('axis:'))).toEqual([]);
        labels.forEach((l, i) => { if (i > 0) expect(l.pose.x).toBeGreaterThan(labels[i - 1]!.pose.x + labels[i - 1]!.pose.width); });
      }
    }
  });
});

describe('the time axis\'s unit', () => {
  const bounds = { from: 12, to: 162, min: 12, max: 162 };
  const wide = () => ({ width: 100, height: 14 });

  it('snaps to the unit of a single visible tick, not to the date format\'s finest field', () => {
    const fitted = fitGanttAxis([at('2025-10-01'), at('2026-03-31')], undefined, bounds, PLOT_THEME, wide);
    expect(fitted.axis.ticks()).toHaveLength(1);
    expect(fitted.tickUnit).toBe('year');
    expect(ganttSnapFor('YYYY-MM-DD', fitted.tickUnit)).toBe(ganttSnapFor('YYYY'));
  });

  it('writes one tick at the start of a span finer than a millisecond', () => {
    const fitted = fitGanttAxis([0.1, 0.3], undefined, bounds, PLOT_THEME, measure);
    expect(fitted.axis.ticks()).toEqual([0.1]);
    expect(fitted.tickUnit).toBe('millisecond');
    const { marks } = compileGantt(chart([{ name: 't', start: { kind: 'date', date: '0.0001' }, end: { kind: 'date', date: '0.0003' } }], { dateFormat: 'X' }), { width: 400, height: 200 }, PLOT_THEME, measure);
    expect(marks.filter((m) => m.key.startsWith('axis:time:label:'))).toHaveLength(1);
    expect(fitGanttAxis([1e16, 1e16 + 0.5], undefined, bounds, PLOT_THEME, measure).axis.ticks()).toEqual([]);
  });
});

describe('an axis label too wide for the chart', () => {
  it('is left out, its tick kept, and the timeline stays on the chart', () => {
    const data = chart([day('A', '2026-01-05')], { axisFormat: 'x'.repeat(35) });
    const { marks, layout } = compileGantt(data, { width: 120, height: 200 }, PLOT_THEME, measure);
    expect(layout.plot.x).toBeGreaterThanOrEqual(12);
    expect(layout.plot.x + layout.plot.width).toBeLessThanOrEqual(108);
    expect(marks.filter((m) => m.key.startsWith('axis:time:label:'))).toEqual([]);
    expect(marks.filter((m) => m.key.startsWith('axis:time:tick:')).length).toBeGreaterThan(0);
    const bar = marks.find((m) => m.key === 'task:0:0')!;
    expect(bar.pose.x + bar.pose.width).toBeLessThanOrEqual(108 + 1e-9);
  });
});

describe('epoch seconds', () => {
  const task = (start: string, end: string): GanttTask => ({ name: 't', start: { kind: 'date', date: start }, end: { kind: 'date', date: end } });

  it('snaps a drag on a subsecond axis to the axis\'s unit, as X writes fractions of a second', () => {
    const { layout } = compileGantt(chart([task('1767225600.1', '1767225600.4')], { dateFormat: 'X' }), { width: 600, height: 200 }, PLOT_THEME, measure);
    expect(layout.snap).toBe(1);
    const data = chart([task('1767225600.1', '1767225600.4')], { dateFormat: 'X' });
    const move = ganttEditor.drag(data, { kind: 'span', datum: { section: 0, task: 0 } }, { width: 600, height: 200 }, PLOT_THEME, measure, 'move')!;
    const moved = move({ x: layout.time.position(1767225600200), y: 0 });
    expect(moved.sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '1767225600.2' });
  });

  it('still snaps to whole seconds on an axis ticking in seconds', () => {
    const { layout } = compileGantt(chart([task('1767225600', '1767225630')], { dateFormat: 'X' }), { width: 600, height: 200 }, PLOT_THEME, measure);
    expect(layout.snap).toBe(1000);
  });
});

describe('a task label that fits neither in nor beside its bar', () => {
  it('stays on the chart for a milestone at the start of the timeline', () => {
    const data = chart([day('m'.repeat(35), '2026-01-05', 0, ['milestone']), day('Long', '2026-01-05', 20)]);
    const { marks, layout } = compileGantt(data, { width: 300, height: 300 }, PLOT_THEME, measure);
    const label = marks.find((m) => m.key === 'task:0:0:label')!;
    expect(label.pose.x).toBeGreaterThanOrEqual(layout.plot.x);
    expect(label.pose.x + label.pose.width).toBeLessThanOrEqual(300);
  });

  it('is set smaller to fit the timeline, and written whole, when it is wider than the timeline', () => {
    const data: GanttData = { kind: 'gantt', dateFormat: 'YYYY-MM-DD', sections: [{ name: 'x'.repeat(30), tasks: [day('y'.repeat(43), '2026-01-05', 20)] }] };
    // Measured at the size asked, as fitting a name smaller needs.
    const sized = (text: string, font: { fontSize: number }) => ({ width: (text.length * 7 * font.fontSize) / 12, height: 14 });
    const { marks, layout } = compileGantt(data, { width: 300, height: 300 }, PLOT_THEME, sized);
    const label = marks.find((m) => m.key === 'task:0:0:label')!;
    expect(label.data.text).toBe('y'.repeat(43));
    expect(label.data.style!.fontSize).toBeLessThan(PLOT_THEME.font.fontSize);
    expect(label.pose.x).toBeGreaterThanOrEqual(layout.plot.x - 1e-9);
    expect(label.pose.x + label.pose.width).toBeLessThanOrEqual(layout.plot.x + layout.plot.width + 1e-9);
  });

  it('stays right of the section names', () => {
    const data: GanttData = {
      kind: 'gantt', dateFormat: 'YYYY-MM-DD',
      sections: [{ name: 'Phase', tasks: [day('x'.repeat(53), '2026-01-05', 1)] }, { name: 'Rest', tasks: [day('B', '2026-01-06', 20)] }],
    };
    const { marks, layout } = compileGantt(data, { width: 500, height: 300 }, PLOT_THEME, measure);
    const label = marks.find((m) => m.key === 'task:0:0:label')!;
    expect(label.pose.x).toBeGreaterThanOrEqual(layout.plot.x);
    expect(label.pose.x + label.pose.width).toBeLessThanOrEqual(layout.plot.x + layout.plot.width);
  });
});
