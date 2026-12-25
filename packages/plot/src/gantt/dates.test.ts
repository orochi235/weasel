import { describe, expect, it } from 'vitest';
import { PLOT_THEME } from '../theme';
import { compileGantt } from './compile';
import { exactGanttDate, formatGanttDate, parseGanttDate } from './dates';
import { ganttEditor } from './editor';
import { setGanttDateFormat } from './structure';
import type { GanttData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });

describe('gantt epoch dates', () => {
  it('writes an epoch date in plain digits, so one past 1e21 reads back', () => {
    expect(formatGanttDate(1e21, 'x')).toBe('1000000000000000000000');
    expect(parseGanttDate(formatGanttDate(1e21, 'x'), 'x')).toBe(1e21);
  });

  it('writes a tiny or huge seconds date in plain digits, so it reads back', () => {
    for (const t of [-0.0001, 1e-6, 1e24, -123.456]) expect(parseGanttDate(formatGanttDate(t, 'X'), 'X')).toBe(t);
    expect(formatGanttDate(-0.0001, 'X')).toBe('-0.0000001');
  });

  it('reads fractional seconds to the exact millisecond', () => {
    expect(formatGanttDate(1001, 'X')).toBe('1.001');
    expect(parseGanttDate('1.001', 'X')).toBe(1001);
    expect(parseGanttDate('-0.0000001', 'X')).toBe(-0.0001);
  });
});

describe('gantt month names', () => {
  it('reads and writes English month names, any case, under MMM and MMMM', () => {
    const jan12 = Date.UTC(2026, 0, 12);
    expect(parseGanttDate('12 Jan 2026', 'DD MMM YYYY')).toBe(jan12);
    expect(parseGanttDate('12 jAN 2026', 'DD MMM YYYY')).toBe(jan12);
    expect(formatGanttDate(jan12, 'DD MMM YYYY')).toBe('12 Jan 2026');
    expect(parseGanttDate('September 3, 2026', 'MMMM D, YYYY')).toBe(Date.UTC(2026, 8, 3));
    expect(formatGanttDate(Date.UTC(2026, 8, 3), 'MMMM D, YYYY')).toBe('September 3, 2026');
    expect(parseGanttDate('12 Sept 2026', 'DD MMM YYYY')).toBeNull();
    expect(parseGanttDate('12 01 2026', 'DD MMM YYYY')).toBeNull();
  });
});

describe('gantt twelve-hour times', () => {
  const F = 'YYYY-MM-DD h:mm A';

  it('reads an hour of 1 to 12 with its meridiem, either case, wherever the meridiem stands', () => {
    expect(parseGanttDate('2026-12-23 2:30 PM', F)).toBe(Date.UTC(2026, 11, 23, 14, 30));
    expect(parseGanttDate('2026-12-23 2:30 pm', F)).toBe(Date.UTC(2026, 11, 23, 14, 30));
    expect(parseGanttDate('2026-12-23 12:00 AM', F)).toBe(Date.UTC(2026, 11, 23, 0, 0));
    expect(parseGanttDate('2026-12-23 12:00 PM', F)).toBe(Date.UTC(2026, 11, 23, 12, 0));
    expect(parseGanttDate('PM 02:30 2026-12-23', 'A hh:mm YYYY-MM-DD')).toBe(Date.UTC(2026, 11, 23, 14, 30));
    expect(parseGanttDate('2026-12-23 0:30 AM', F)).toBeNull();
    expect(parseGanttDate('2026-12-23 13:30 PM', F)).toBeNull();
  });

  it('writes the hour 1 to 12 with AM or PM, or am or pm, and reads it back', () => {
    const t = Date.UTC(2026, 11, 23, 14, 30);
    expect(formatGanttDate(t, F)).toBe('2026-12-23 2:30 PM');
    expect(formatGanttDate(t, 'YYYY hh:mm a')).toBe('2026 02:30 pm');
    expect(formatGanttDate(Date.UTC(2026, 11, 23), F)).toBe('2026-12-23 12:00 AM');
    expect(formatGanttDate(Date.UTC(2026, 11, 23, 12), F)).toBe('2026-12-23 12:00 PM');
    expect(parseGanttDate(formatGanttDate(t, F), F)).toBe(t);
  });

  it('reads an hour with no meridiem as written, so an afternoon it cannot write is refused', () => {
    expect(parseGanttDate('2026-12-23 2:30', 'YYYY-MM-DD h:mm')).toBe(Date.UTC(2026, 11, 23, 2, 30));
    expect(exactGanttDate(Date.UTC(2026, 11, 23, 14, 30), 'YYYY-MM-DD h:mm')).toBeNull();
  });

  it('drags a task in a twelve-hour chart and moves its dates into the format', () => {
    const data: GanttData = {
      kind: 'gantt', dateFormat: F,
      sections: [{ tasks: [{ name: 't', start: { kind: 'date', date: '2026-12-23 9:00 AM' }, end: { kind: 'date', date: '2026-12-23 5:00 PM' } }] }],
    };
    const { layout } = compileGantt(data, { width: 600, height: 200 }, PLOT_THEME, measure);
    const move = ganttEditor.drag(data, { kind: 'span', datum: { section: 0, task: 0 } }, { width: 600, height: 200 }, PLOT_THEME, measure, 'move')!;
    const moved = move({ x: layout.time.position(Date.UTC(2026, 11, 23, 13)), y: 0 });
    expect(moved.sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '2026-12-23 1:00 PM' });
    const rewritten = setGanttDateFormat({ ...data, dateFormat: 'YYYY-MM-DD HH:mm', sections: [{ tasks: [{ ...data.sections[0]!.tasks[0]!, start: { kind: 'date', date: '2026-12-23 14:30' }, end: { kind: 'duration', amount: 1, unit: 'h' } }] }] }, 'YYYY-MM-DD hh:mm A');
    expect(rewritten.sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '2026-12-23 02:30 PM' });
  });
});
