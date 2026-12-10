import { afterEach, describe, expect, it } from 'vitest';
import { ageOf, isoDay } from '../isoDay';

const TZ = process.env.TZ;
afterEach(() => {
  if (TZ === undefined) delete process.env.TZ;
  else process.env.TZ = TZ;
});

describe('a demo date', () => {
  it('falls in the same month on the demo page as its day does on Demo updates, wherever the reader is', () => {
    const iso = '2026-10-31T22:00:00-05:00';
    const later = Date.parse('2027-03-01T00:00:00Z');
    for (const tz of ['America/Chicago', 'UTC', 'Asia/Tokyo']) {
      process.env.TZ = tz;
      expect(isoDay(iso), tz).toBe('2026-11-01');
      expect(ageOf(iso, later), tz).toMatch(/Nov.*2026/);
    }
  });

  it('reads as days or weeks while it is recent', () => {
    const now = Date.parse('2026-11-19T12:00:00Z');
    expect(ageOf('2026-11-19T09:00:00Z', now)).toBe('today');
    expect(ageOf('2026-11-16T09:00:00Z', now)).toBe('3d ago');
    expect(ageOf('2026-11-01T09:00:00Z', now)).toBe('2w ago');
  });

  it('reads as its month, not "today", when it falls on a later day than the reader\'s', () => {
    const now = Date.parse('2026-11-19T12:00:00Z');
    expect(ageOf('2026-11-22T09:00:00Z', now)).toMatch(/Nov.*2026/);
  });
});

describe('a date that does not parse', () => {
  it('has no day and no age, rather than NaN or "Invalid Date"', () => {
    expect(isoDay('not a date')).toBeUndefined();
    expect(ageOf('not a date', Date.parse('2026-11-19T12:00:00Z'))).toBeUndefined();
  });
});

describe('today', () => {
  it('is the UTC day isoDay gives, not the last 24 hours', () => {
    const now = Date.parse('2026-11-29T10:00:00Z');
    expect(isoDay('2026-11-28T23:00:00Z')).toBe('2026-11-28');
    expect(ageOf('2026-11-28T23:00:00Z', now)).toBe('1d ago');
    expect(ageOf('2026-11-29T00:30:00Z', now)).toBe('today');
  });
});
