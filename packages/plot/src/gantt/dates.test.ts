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
