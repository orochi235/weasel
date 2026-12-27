import { describe, expect, it } from 'vitest';
import { bytes, duration, instant, nextChangeFor, parseAs, present, registerUnit, relative, tag, type RelativeDisplay } from '../index';

const en = { locale: 'en-US' };

describe('instant', () => {
  it('takes a style or single fields, never both', () => {
    instant({ fields: { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' } });
    instant({ fields: { year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false } });
    // @ts-expect-error Intl throws on a style beside a single field.
    instant({ fields: { dateStyle: 'short', hour: '2-digit', minute: '2-digit' } });
    // @ts-expect-error The same for a time style beside a zone name.
    instant({ fields: { timeStyle: 'short', timeZoneName: 'short' } });
    expect(() => new Intl.DateTimeFormat('en-US', { dateStyle: 'short', hour: '2-digit' })).toThrow(TypeError);
  });

  it('shows the millisecond a value in seconds names, near the epoch too', () => {
    const elapsed = instant({ fields: { second: 'numeric', fractionalSecondDigits: 3 }, timeZone: 'UTC' });
    expect(present(tag(1.001, elapsed), undefined, en).text).toBe('1.001');
  });

  it('shows the millisecond a ms-tagged value names', () => {
    const fields = { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23' } as const;
    const q = tag(1073741824001, instant({ fields, timeZone: 'UTC' }), 'ms');
    expect(present(q, undefined, en).text).toBe('13:37:04.001');
  });

  it('writes an ISO year with its era and four digits', () => {
    const iso = (text: string) => present(tag(Date.parse(text), instant({ iso: 'date', timeZone: 'UTC' }), 'ms'), undefined, en).text;
    expect(iso('0001-03-01T00:00:00Z')).toBe('0001-03-01');
    expect(iso('0000-03-01T00:00:00Z')).toBe('0000-03-01');
    expect(iso('-000044-03-15T00:00:00Z')).toBe('-000044-03-15');
    expect(iso('+012026-11-26T00:00:00Z')).toBe('+012026-11-26');
  });

  it('writes a time past what a Date holds as its number', () => {
    expect(present(tag(9e15, instant({ timeZone: 'UTC' }), 'ms'), undefined, en).text).toBe('9000000000000000');
    expect(present(tag(-9e12, instant({ iso: 'date', timeZone: 'UTC' })), undefined, en).text).toBe('−9000000000000');
  });

  it('reads back the number it writes for a time past a Date, and no other number', () => {
    const iso = instant({ iso: 'minute', timeZone: 'UTC' });
    const local = instant({ timeZone: 'UTC' });
    for (const d of [iso, local]) {
      expect(parseAs('1700000000000000', d, en)).toBe(1_700_000_000_000_000);
      expect(parseAs(present(tag(-9e12, d), undefined, en).text, d, en)).toBe(-9e12);
      expect(parseAs('2026', d, en)).toBeNaN();
      expect(parseAs('1700000000', d, en)).toBeNaN();
      expect(parseAs('', d, en)).toBeNaN();
      expect(parseAs('0x1fffffffffffff', d, en)).toBeNaN();
    }
    // In milliseconds, 9e15 is past a Date and 9e12 is not.
    expect(parseAs('9000000000000000', iso, { ...en, unit: 'ms' })).toBe(9e15);
    expect(parseAs('9000000000000', iso, { ...en, unit: 'ms' })).toBeNaN();
  });
});

describe('relative wakes', () => {
  const text = (seconds: number, d: RelativeDisplay) => present(tag(seconds, d), undefined, en).text;

  /** The wait from `seconds` at `rate`, checked to land on the text's change and not before it. */
  function wake(seconds: number, d: RelativeDisplay, rate: number): number {
    const t = nextChangeFor(tag(seconds, d), rate, undefined, en);
    expect(text(seconds + rate * t, d)).not.toBe(text(seconds, d));
    expect(text(seconds + rate * t * 0.99, d)).toBe(text(seconds, d));
    return t;
  }

  it('wakes where a fractional threshold lets the smaller unit back', () => {
    expect(wake(3, relative({ thresholds: { second: 1.5 } }), -1)).toBeCloseTo(1, 2);
  });

  it('wakes at the highest boundary among the smaller units', () => {
    expect(wake(121, relative({ thresholds: { second: 120, minute: 1 } }), -1)).toBeCloseTo(1, 2);
  });

  it('wakes at once when zero heads into the past', () => {
    const d = relative({ smallest: 'minute' });
    const t = nextChangeFor(tag(0, d), -1, undefined, en);
    expect(t).toBeLessThan(0.01);
    expect(text(-t, d)).toBe('0 min. ago');
  });

  it('wakes past now when the text reads the same either side of it', () => {
    expect(wake(0.5, relative({ numeric: 'auto' }), -1)).toBeCloseTo(1.5, 2);
    expect(wake(0, relative({ numeric: 'auto' }), -1)).toBeCloseTo(1, 2);
  });
});


describe('a value tagged with a unit in any text the catalog finds it by', () => {
  it('counts in that time unit, whichever kind shows it', () => {
    const release = registerUnit({ name: 'minute', symbol: { text: 'min', aliases: ['mins'] }, intl: 'minute' });
    try {
      const two = present(tag(2, duration(), 'mins'), undefined, en);
      expect([two.text, two.spoken]).toEqual(['2:00', '2 minutes']);
      expect(parseAs('2:00', duration(), { ...en, unit: 'mins' })).toBe(2);
      const clock = instant({ iso: 'minute', timeZone: 'UTC' });
      expect(present(tag(2, clock, 'mins'), undefined, en).text).toBe('1970-01-01 00:02');
      expect(parseAs('1970-01-01 00:02', clock, { ...en, unit: 'mins' })).toBe(2);
      expect(present(tag(-2, relative(), 'mins'), undefined, en).text).toBe('2 min. ago');
    } finally {
      release();
    }
  });

  it('keeps a time symbol\'s own meaning under a unit registered over it', () => {
    const release = registerUnit({ name: 'siemens', symbol: 's' });
    try {
      expect(present(tag(90, duration(), 's'), undefined, en).text).toBe('1:30');
    } finally {
      release();
    }
  });

  it('counts in that byte unit', () => {
    expect(present(tag(2, bytes(), 'megabyte'), undefined, en).text).toBe('2 MB');
    expect(parseAs('2 MiB', bytes(), { ...en, unit: 'kibibyte' })).toBe(2048);
    const release = registerUnit({ name: 'megabyte', symbol: { text: 'MB', aliases: ['Mo'] }, intl: 'megabyte' });
    try {
      expect(present(tag(2, bytes(), 'Mo'), undefined, en).text).toBe('2 MB');
    } finally {
      release();
    }
  });
});
