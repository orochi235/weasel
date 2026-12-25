import { describe, expect, it } from 'vitest';
import { parseGanttDate } from './dates';
import { DAY, addGanttDuration, ganttDurationBetween, scheduleGantt } from './schedule';
import type { GanttTask } from './types';
import { NO_EXCLUDES, createGanttExcludes } from './workdays';

const at = (date: string) => parseGanttDate(date, 'YYYY-MM-DD')!;
const none = NO_EXCLUDES;

describe('gantt month durations', () => {
  it('holds a month-end start to the target month’s last day, as Day.js adds months', () => {
    expect(addGanttDuration(at('2024-01-31'), 1, 'M', none)).toBe(at('2024-02-29'));
    expect(addGanttDuration(at('2024-03-31'), 1, 'M', none)).toBe(at('2024-04-30'));
    expect(addGanttDuration(at('2024-02-29'), 1, 'y', none)).toBe(at('2025-02-28'));
    expect(addGanttDuration(at('2024-01-15'), 2, 'M', none)).toBe(at('2024-03-15'));
  });

  it('takes a fraction of a month toward the next whole month, so a longer duration never ends sooner', () => {
    const jan31 = at('2026-01-31');
    const almost = addGanttDuration(jan31, 0.99, 'M', none);
    expect(almost).toBeLessThan(addGanttDuration(jan31, 1, 'M', none));
    expect(almost).toBeGreaterThan(addGanttDuration(jan31, 0.5, 'M', none));
    expect(addGanttDuration(jan31, 0.5, 'M', none)).toBe(jan31 + 14 * DAY);
    expect(addGanttDuration(jan31, -0.5, 'M', none)).toBe(jan31 - 15.5 * DAY);
    for (let k = 0; k < 40; k++) {
      const [a, b] = [k / 10, (k + 1) / 10];
      expect(addGanttDuration(jan31, a, 'M', none)).toBeLessThanOrEqual(addGanttDuration(jan31, b, 'M', none));
    }
  });

  it('reads back the months a span was drawn from', () => {
    expect(ganttDurationBetween(at('2024-01-31'), at('2024-02-29'), 'M', none)).toBe(1);
    expect(ganttDurationBetween(at('2024-01-01'), at('2024-12-01'), 'M', none)).toBe(11);
    expect(ganttDurationBetween(at('2024-02-29'), at('2025-02-28'), 'y', none)).toBe(1);
  });

  it('reads back the exact months of a span thousands of years long', () => {
    expect(ganttDurationBetween(at('2000-01-01'), at('9999-01-01'), 'M', none)).toBe(95_988);
    expect(ganttDurationBetween(at('2000-01-01'), at('9999-01-01'), 'y', none)).toBe(7_999);
  });
});

describe('ganttDurationBetween', () => {
  const weekends = createGanttExcludes([0, 6], []);

  it('counts calendar days past the span addGanttDuration walks, as it does', () => {
    const start = at('2024-01-01');
    expect(ganttDurationBetween(start, addGanttDuration(start, 150_000, 'd', weekends), 'd', weekends)).toBe(150_000);
  });

  it('counts only days not excluded up to that span', () => {
    const start = at('2024-01-01');
    expect(ganttDurationBetween(start, addGanttDuration(start, 99_000, 'd', weekends), 'd', weekends)).toBe(99_000);
    expect(ganttDurationBetween(start, addGanttDuration(start, 10, 'd', weekends), 'd', weekends)).toBe(10);
  });

  it('takes the count whose end falls nearest a pointer in an excluded gap', () => {
    expect(ganttDurationBetween(at('2026-01-09'), at('2026-01-12'), 'd', weekends)).toBe(2);
    expect(ganttDurationBetween(at('2026-01-09'), at('2026-01-11'), 'd', weekends)).toBe(1);
  });

  it('runs a timed day duration past excluded days from the hour it starts', () => {
    expect(addGanttDuration(Date.UTC(2026, 0, 9, 12), 1, 'd', weekends)).toBe(Date.UTC(2026, 0, 12, 12));
    expect(ganttDurationBetween(Date.UTC(2026, 0, 9, 12), Date.UTC(2026, 0, 12, 12), 'd', weekends)).toBe(1);
  });

  it('skips excluded days however long the duration, so a longer one never ends sooner', () => {
    const start = at('2024-01-01');
    const ends = [99_999, 100_000, 100_001, 100_002].map((n) => addGanttDuration(start, n, 'd', weekends));
    for (let i = 1; i < ends.length; i++) expect(ends[i]).toBeGreaterThan(ends[i - 1]!);
    expect((ends[1]! - start) / DAY).toBe(139_998);
  });

  it('reads back a long duration from the end it draws, in days and weeks', () => {
    const start = at('2024-01-01');
    expect(ganttDurationBetween(start, addGanttDuration(start, 100_001, 'd', weekends), 'd', weekends)).toBe(100_001);
    const weeks = ganttDurationBetween(start, start + 140_000 * DAY, 'w', weekends);
    expect(Math.abs(addGanttDuration(start, weeks, 'w', weekends) - (start + 140_000 * DAY))).toBeLessThan(7 * DAY);
  });
});

describe('scheduleGantt', () => {
  it('schedules a long chain of forward `after` dependencies without overflowing the stack', () => {
    const n = 20_000;
    const tasks: GanttTask[] = Array.from({ length: n }, (_, i) => ({
      name: `t${i}`, id: `t${i}`,
      start: i === n - 1 ? { kind: 'date', date: '2024-01-01' } : { kind: 'after', ids: [`t${i + 1}`] },
      end: { kind: 'duration', amount: 1, unit: 'h' },
    }));
    const { spans } = scheduleGantt({ kind: 'gantt', sections: [{ tasks }] });
    expect(spans[0]![0]!.start).toBe(at('2024-01-01') + (n - 1) * 3_600_000);
  });

  it('breaks a dependency cycle on a dependency, keeping each task its duration and its followers after it', () => {
    const day = (id: string, after: string): GanttTask => ({
      name: id, id, start: { kind: 'after', ids: [after] }, end: { kind: 'duration', amount: 1, unit: 'd' },
    });
    const { spans } = scheduleGantt({
      kind: 'gantt',
      sections: [{ tasks: [day('a', 'b'), day('b', 'a'), day('c', 'a'), { name: 'anchor', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'duration', amount: 1, unit: 'd' } }] }],
    });
    const [a, b, c] = spans[0]!;
    expect(b).toEqual({ start: at('2024-01-01'), end: at('2024-01-02') });
    expect(a).toEqual({ start: at('2024-01-02'), end: at('2024-01-03') });
    expect(c!.start).toBe(a!.end);
  });
});
