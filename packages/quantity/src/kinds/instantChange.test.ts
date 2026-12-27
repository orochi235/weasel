import { describe, expect, it } from 'vitest';
import { instant, nextChangeFor, present, tag, type InstantFields } from '../index';

const en = { locale: 'en-US' };
const NY = 'America/New_York';

/**
 * Milliseconds of epoch from `start`, moving in `dir`, to where the text `fields` write first changes: walked
 * `coarse` milliseconds at a time, then one at a time inside the step that changed.
 */
function walked(start: number, fields: InstantFields, timeZone: string, dir: 1 | -1, coarse: number): number {
  const f = new Intl.DateTimeFormat('en-US', { ...fields, timeZone });
  const from = f.format(start);
  let t = 0;
  while (f.format(start + dir * (t + coarse)) === from) t += coarse;
  while (f.format(start + dir * (t + 1)) === from) t += 1;
  // A time value truncates toward zero, so between the last whole millisecond that holds and the first that does not,
  // the text is the one on the side nearer the epoch.
  const held = start + dir * t;
  const nearerEpochHolds = Math.abs(held) < Math.abs(held + dir);
  return nearerEpochHolds ? t + 1 : t;
}

/** The kind's own answer, in milliseconds of epoch, for a value in seconds moving at `rate` seconds a second. */
function own(start: number, fields: InstantFields, timeZone: string, rate: number): number {
  return nextChangeFor(tag(start / 1000, instant({ fields, timeZone })), rate, undefined, en) * Math.abs(rate) * 1000;
}

describe('an instant readout wakes when its text first changes', () => {
  const cases: [string, number, InstantFields, string, number][] = [
    ['a day period alone, at UTC midnight', 0, { dayPeriod: 'long' }, 'UTC', 1000],
    ['a day period alone, before noon', Date.UTC(2026, 10, 26, 11, 59, 30), { dayPeriod: 'long' }, 'UTC', 1000],
    ['a day period alone, at noon', Date.UTC(2026, 10, 26, 12), { dayPeriod: 'long' }, 'UTC', 1000],
    ['a day period alone, across the fall-back night', Date.UTC(2026, 10, 1, 4), { dayPeriod: 'long' }, NY, 1000],
    ['a day period alone, across the spring-forward night', Date.UTC(2026, 2, 8, 5), { dayPeriod: 'long' }, NY, 1000],
    ['an hour in the repeated hour', Date.UTC(2026, 10, 1, 5, 30), { hour: 'numeric' }, NY, 1000],
    ['an hour and its zone in the repeated hour', Date.UTC(2026, 10, 1, 5, 30), { hour: 'numeric', timeZoneName: 'short' }, NY, 1000],
    ['a 12-hour time', Date.UTC(2026, 10, 26, 14, 32, 5, 250), { hour: 'numeric', minute: '2-digit' }, 'Asia/Kathmandu', 1000],
    ['tenths of a second', Date.UTC(2026, 10, 26, 14, 32, 5, 250), { second: '2-digit', fractionalSecondDigits: 1 }, 'UTC', 1],
    ['a weekday', Date.UTC(2026, 10, 26, 14), { weekday: 'long' }, 'Asia/Kathmandu', 60_000],
    ['a short date', Date.UTC(2026, 10, 26, 14), { dateStyle: 'short' }, NY, 60_000],
  ];

  for (const [name, start, fields, timeZone, coarse] of cases) {
    for (const rate of [1, -1, 1 / 1000, -60]) {
      it(`${name}, at ${rate}`, () => {
        const dir = rate > 0 ? 1 : -1;
        const expected = walked(start, fields, timeZone, dir, coarse);
        const answer = own(start, fields, timeZone, rate);
        expect(answer).toBeGreaterThanOrEqual(expected);
        // A hair past: a few hundredths of a millisecond of epoch at most, at any rate.
        expect(answer - expected).toBeLessThan(0.05);
      });
    }
  }

  it.each([
    [{ year: 'numeric', timeZoneName: 'short' }, NY, '2026-03-15', '2026-03-08T07:00Z', '2026-11-01T06:00Z'],
    [{ year: 'numeric', timeZoneName: 'short' }, NY, '2026-11-02', '2026-11-01T06:00Z', '2027-01-01T05:00Z'],
    [{ month: 'long', timeZoneName: 'short' }, NY, '2026-03-15', '2026-03-08T07:00Z', '2026-04-01T04:00Z'],
    [{ year: 'numeric', timeZoneName: 'short' }, 'UTC', '2026-03-15', '2026-01-01T00:00Z', '2027-01-01T00:00Z'],
  ] satisfies [InstantFields, string, string, string, string][])('wakes at the change of %j in %s nearest %s', (fields, zone, from, before, after) => {
    const start = Date.parse(from);
    expect(own(start, fields, zone, 1)).toBeCloseTo(Date.parse(after) - start, 0);
    expect(own(start, fields, zone, -1)).toBeCloseTo(start - Date.parse(before), 0);
  });

  it('wakes at a clock change that turns the text back and out again inside one step', () => {
    // At 12:01 AM on 7 November 2010 St. John's went back to 11:01 PM on the 6th.
    const start = Date.UTC(2010, 10, 7, 2, 30, 30);
    for (const fields of [{ day: 'numeric' }, { day: 'numeric', hour: 'numeric' }] satisfies InstantFields[]) {
      expect(own(start, fields, 'America/St_Johns', 1)).toBeCloseTo(30_000, 0);
    }
    const after = Date.UTC(2010, 10, 7, 2, 40);
    expect(own(after, { day: 'numeric' }, 'America/St_Johns', -1)).toBeCloseTo(9 * 60_000, 0);
  });

  it('reads an ms-tagged value and an ISO display', () => {
    const atMidnight = nextChangeFor(tag(0, instant({ fields: { dayPeriod: 'long' }, timeZone: 'UTC' }), 'ms'), 1, undefined, en);
    expect(atMidnight).toBeCloseTo(walked(0, { dayPeriod: 'long' }, 'UTC', 1, 1000), 6);
    const iso = instant({ iso: 'minute', timeZone: 'UTC' });
    expect(nextChangeFor(tag(Date.UTC(2026, 10, 26, 14, 32, 30) / 1000, iso), 1, undefined, en)).toBeCloseTo(30, 4);
    expect(nextChangeFor(tag(Date.UTC(2026, 10, 26, 14, 32, 30) / 1000, iso), -1, undefined, en)).toBeCloseTo(30, 4);
  });

  it('lands past the change once the readout adds the wait to its value', () => {
    const d = instant({ fields: { dayPeriod: 'long' }, timeZone: 'UTC' });
    const text = (v: number) => present(tag(v, d), undefined, en).text;
    for (const rate of [1, -1, 1e-3, -1e-6]) {
      const t = nextChangeFor(tag(0, d), rate, undefined, en);
      expect(text(0 + rate * t), `at ${rate}`).not.toBe(text(0));
    }
  });

  it('answers a time past a Date by searching its number, and finds a year a day at a time', () => {
    expect(nextChangeFor(tag(9e15, instant({ timeZone: 'UTC' }), 'ms'), 1, undefined, en)).toBeGreaterThan(0);
    const start = Date.UTC(2026, 0, 1, 12);
    expect(own(start, { year: 'numeric' }, 'UTC', 1)).toBeCloseTo(Date.UTC(2027, 0, 1) - start, 1);
  });
});
