import { describe, expect, it } from 'vitest';
import { DAY, addWorkdays, createGanttExcludes, isExcludedDay, workdaysBetween } from './workdays';

const monday = Date.UTC(2024, 0, 1) / DAY;
const ex = createGanttExcludes([0, 6], [monday + 2, monday + 9, monday + 12, monday + 40]);

/** Where `days` whole days from day `from` end, walked a day at a time. */
function walked(from: number, days: number): number {
  let d = from;
  for (let left = days; left > 0; d++) if (!isExcludedDay(ex, d)) left--;
  return d * DAY;
}

describe('workdays', () => {
  it('counts weekdays and listed dates as a day-by-day walk does', () => {
    for (let from = monday - 3; from < monday + 14; from++) {
      for (const days of [1, 2, 5, 6, 7, 13, 40]) {
        const end = addWorkdays(from * DAY, days, ex);
        expect(end).toBe(walked(from, days));
        expect(workdaysBetween(from * DAY, end, ex)).toBe(days);
      }
    }
  });

  it('drops a listed date on an excluded weekday and every exclusion when all seven weekdays are', () => {
    expect(createGanttExcludes([0, 6], [monday + 5]).dates).toEqual([]);
    expect(addWorkdays(monday * DAY, 3, createGanttExcludes([0, 1, 2, 3, 4, 5, 6], [monday]))).toBe((monday + 3) * DAY);
  });
});
