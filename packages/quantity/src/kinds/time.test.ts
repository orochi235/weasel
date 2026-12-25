import { describe, expect, it } from 'vitest';
import { instant, nextChangeFor, parseAs, present, relative, tag, type RelativeDisplay } from '../index';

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

