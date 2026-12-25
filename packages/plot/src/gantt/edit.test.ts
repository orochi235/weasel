import { describe, expect, it, vi } from 'vitest';
import { PLOT_THEME } from '../theme';
import { compileGantt } from './compile';
import { firstGanttDateFrom } from './dates';
import { setGanttEndDay, setGanttStartDay } from './edit';
import { ganttEditor } from './editor';
import { DAY, scheduleGantt } from './schedule';
import type { GanttData, GanttTask } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 800, height: 400 };

const chart = (dateFormat: string, ...tasks: GanttTask[]): GanttData => ({ kind: 'gantt', dateFormat, sections: [{ tasks }] });

/** The drag `part` of task `task` takes, and where an instant stands on the chart's time axis. */
function dragOf(data: GanttData, task: number, part: 'move' | 'end') {
  const { marks, layout } = compileGantt(data, SIZE, PLOT_THEME, measure);
  const trait = marks.find((m) => m.key === `task:0:${task}`)!.data.plotMark;
  return { drag: ganttEditor.drag(data, trait, SIZE, PLOT_THEME, measure, part)!, x: (t: number) => layout.time.position(t), layout };
}

describe('dragging a gantt task', () => {
  it('snaps to the finest field its dateFormat writes, so a minute chart moves by the minute', () => {
    const data = chart('YYYY-MM-DD HH:mm', { name: 'a', start: { kind: 'date', date: '2026-01-05 09:15' }, end: { kind: 'duration', amount: 10, unit: 'm' } });
    const { drag, x } = dragOf(data, 0, 'move');
    expect(drag({ x: x(Date.UTC(2026, 0, 5, 9, 16, 10)), y: 0 }).sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '2026-01-05 09:16' });
  });

  it('snaps no finer than the axis ticks, so a chart spanning days moves by whole hours though its format writes minutes', () => {
    const data = chart('YYYY-MM-DD HH:mm', { name: 'a', start: { kind: 'date', date: '2026-01-05 09:15' }, end: { kind: 'duration', amount: 3, unit: 'd' } });
    const { drag, x } = dragOf(data, 0, 'move');
    const start = drag({ x: x(Date.UTC(2026, 0, 6, 9, 16, 10)), y: 0 }).sections[0]!.tasks[0]!.start;
    expect(start).toMatchObject({ kind: 'date', date: expect.stringMatching(/^2026-01-0\d \d\d:00$/) });
  });
});

describe('a gantt drag that does not move a task', () => {
  const after = chart('YYYY-MM-DD',
    { name: 'a', id: 'a', start: { kind: 'date', date: '2026-01-05' }, end: { kind: 'duration', amount: 3, unit: 'd' } },
    { name: 'b', start: { kind: 'after', ids: ['a'] }, end: { kind: 'duration', amount: 1.5, unit: 'h' } });
  const jan8 = Date.UTC(2026, 0, 8);

  it('keeps a start that follows another task when the drag ends where the task starts, or in its snap', () => {
    const { drag, x } = dragOf(after, 1, 'move');
    expect(drag({ x: x(jan8), y: 40 })).toBe(after);
    expect(drag({ x: x(jan8 + 3_600_000), y: 0 })).toBe(after);
    expect(drag({ x: x(jan8 + 86_400_000), y: 0 }).sections[0]!.tasks[1]!.start).toEqual({ kind: 'date', date: '2026-01-09' });
  });

  it('keeps a fractional duration when the end is dragged only up or down', () => {
    const { drag, x } = dragOf(after, 1, 'end');
    expect(drag({ x: x(jan8 + 5_400_000), y: 40 })).toBe(after);
    expect(drag({ x: x(jan8 + 3 * 3_600_000), y: 0 }).sections[0]!.tasks[1]!.end).toEqual({ kind: 'duration', amount: 3, unit: 'h' });
  });
});

describe('gantt date edits', () => {
  const day = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

  it('changes nothing for a date the format writes as text that reads back as another date', () => {
    const data = chart('YYYYMD', { name: 'a', start: { kind: 'date', date: '202615' }, end: { kind: 'date', date: '2026120' } });
    expect(setGanttStartDay(data, 0, 0, day(2026, 1, 11))).toBe(data);
    expect(setGanttEndDay(data, 0, 0, day(2026, 1, 11))).toBe(data);
    expect(setGanttStartDay(data, 0, 0, day(2026, 1, 6)).sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '202616' });
    expect(setGanttEndDay(data, 0, 0, day(2026, 11, 2)).sections[0]!.tasks[0]!.end).toEqual({ kind: 'date', date: '2026112' });
  });

  it('still writes a date past the years its format reads at the last one', () => {
    const data = chart('YYYY-MM-DD', { name: 'a', start: { kind: 'date', date: '2026-01-05' }, end: { kind: 'duration', amount: 1, unit: 'd' } });
    expect(setGanttStartDay(data, 0, 0, day(9999, 12, 31) + 5 * 86_400_000).sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '9999-12-31' });
  });

  it('writes a date end at the first date the format writes not before the start', () => {
    const data = chart('YYYY-MM-DD',
      { name: 'a', id: 'a', start: { kind: 'date', date: '2026-01-05' }, end: { kind: 'duration', amount: 12, unit: 'h' } },
      { name: 'b', start: { kind: 'after', ids: ['a'] }, end: { kind: 'date', date: '2026-01-07' } });
    expect(setGanttEndDay(data, 0, 1, day(2026, 1, 4)).sections[0]!.tasks[1]!.end).toEqual({ kind: 'date', date: '2026-01-06' });
  });

  it('moves an end held to the start past dates whose text does not read back to the first that does', () => {
    const data = chart('YYYYMD',
      { name: 'a', id: 'a', start: { kind: 'date', date: '202619' }, end: { kind: 'duration', amount: 12, unit: 'h' } },
      { name: 'b', start: { kind: 'after', ids: ['a'] }, end: { kind: 'date', date: '202631' } });
    expect(setGanttEndDay(data, 0, 1, day(2026, 1, 4)).sections[0]!.tasks[1]!.end).toEqual({ kind: 'date', date: '202621' });
  });

  it('refuses an end whose only writable dates fall before the start', () => {
    const data = chart('YY-MM-DD',
      { name: 'a', id: 'a', start: { kind: 'date', date: '68-12-31' }, end: { kind: 'duration', amount: 2, unit: 'd' } },
      { name: 'b', start: { kind: 'after', ids: ['a'] }, end: { kind: 'date', date: '68-12-31' } });
    expect(setGanttEndDay(data, 0, 1, day(2069, 1, 10))).toBe(data);
    expect(setGanttEndDay(data, 0, 1, day(2068, 1, 1))).toBe(data);
  });

  it('never walks a fine field across a year to find a date it cannot write', () => {
    expect(firstGanttDateFrom(Date.UTC(1970, 0, 1, 5), 'mm:ss')).toBeNull();
    expect(firstGanttDateFrom(Date.UTC(1970, 0, 1, 0, 5), 'mm:ss')).toBe('05:00');
    expect(firstGanttDateFrom(Date.UTC(1970, 0, 1, 0, 5, 0, 500), 'mm:ss')).toBe('05:01');
  });
});

describe('a gantt with no written date', () => {
  it('anchors a year-less format on the day its dates read as, so a drag stays on the chart', () => {
    const day: GanttTask['end'] = { kind: 'duration', amount: 1, unit: 'd' };
    const data = chart('HH:mm', { name: 'a', start: { kind: 'previous' }, end: day }, { name: 'b', start: { kind: 'previous' }, end: day });
    expect(scheduleGantt(data, Date.UTC(2026, 0, 14, 15)).spans[0]![0]!.start).toBe(0);
    const { drag, x } = dragOf(data, 0, 'move');
    expect(drag({ x: x(3_600_000), y: 0 }).sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '01:00' });
  });

  it('anchors a month-day format on 1970-01-01 rather than on today held to 1970, so a drag writes its new day', () => {
    const day: GanttTask['end'] = { kind: 'duration', amount: 1, unit: 'd' };
    const data = chart('MM-DD', { name: 'a', start: { kind: 'previous' }, end: day }, { name: 'b', start: { kind: 'previous' }, end: day });
    const today = Date.UTC(2026, 11, 23, 15);
    expect(scheduleGantt(data, today).spans[0]!.map((s) => s.start)).toEqual([0, DAY]);
    vi.useFakeTimers();
    vi.setSystemTime(today);
    try {
      const { drag, x } = dragOf(data, 1, 'move');
      expect(drag({ x: x(4 * DAY), y: 0 }).sections[0]!.tasks[1]!.start).toEqual({ kind: 'date', date: '01-05' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('anchors a dated format on today', () => {
    const data = chart('YYYY-MM-DD', { name: 'a', start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' } });
    expect(scheduleGantt(data, Date.UTC(2026, 0, 14, 15)).spans[0]![0]!.start).toBe(Date.UTC(2026, 0, 14));
  });
});
