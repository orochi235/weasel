import { describe, expect, it } from 'vitest';
import { formatGanttDate, parseGanttDate } from './dates';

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
