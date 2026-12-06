import { describe, expect, it } from 'vitest';
import { instant, present, tag } from '../index';

const en = { locale: 'en-US' };

describe('instant', () => {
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
});
