import { afterEach, describe, expect, it, vi } from 'vitest';
import { instant, parseAs, present, tag, type InstantDisplay } from '../index';

const at = Date.UTC(2026, 10, 26, 14, 32) / 1000;
const runtimeZone = process.env['TZ'];

afterEach(() => {
  if (runtimeZone === undefined) delete process.env['TZ'];
  else process.env['TZ'] = runtimeZone;
});

/** `seconds` written through `display` in `locale`, then read back through it. */
function roundTrip(seconds: number, display: InstantDisplay, locale = 'en-US'): number {
  const text = present(tag(seconds, display), undefined, { locale }).text;
  return parseAs(text, display, { locale });
}

describe('instant text read back', () => {
  it('reads its own text in its own zone, whatever the runtime\'s', () => {
    process.env['TZ'] = 'America/New_York';
    expect(roundTrip(at, instant({ timeZone: 'UTC' }))).toBe(at);
    expect(roundTrip(at, instant({ iso: 'minute', timeZone: 'UTC' }))).toBe(at);
    expect(roundTrip(at, instant({ iso: 'date', timeZone: 'Asia/Tokyo' }))).toBe(Date.UTC(2026, 10, 26) / 1000 - 9 * 3600);
  });

  it('follows the viewer\'s zone when it changes', () => {
    // A test worker cannot move its own runtime's zone, so the runtime is made to report another.
    const iso = instant({ iso: 'minute' });
    const real = new Intl.DateTimeFormat().resolvedOptions();
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    for (const [timeZone, text] of [['America/New_York', '2026-11-26 09:32'], ['America/Los_Angeles', '2026-11-26 06:32']] as const) {
      spy.mockReturnValue({ ...real, timeZone });
      expect(present(tag(at, iso), undefined, { locale: 'en-US' }).text).toBe(text);
      expect(parseAs(text, iso)).toBe(at);
    }
    spy.mockRestore();
  });

  it('reads an offset or Z the text names over its zone', () => {
    const d = instant({ timeZone: 'Asia/Tokyo' });
    expect(parseAs('2026-11-26T14:32Z', d)).toBe(at);
    expect(parseAs('2026-11-26T19:32+05:00', d)).toBe(at);
    expect(parseAs('Thu Nov 26 2026 09:32:00 GMT-0500 (Eastern Standard Time)', d)).toBe(at);
  });

  it('reads ISO fractions smaller than one millisecond on both sides of the epoch', () => {
    const display = instant({ iso: 'second', timeZone: 'UTC' });
    for (const [text, expected] of [
      ['1970-01-01T00:00:00.0005', 0.0005],
      ['1969-12-31T23:59:59.9995', -0.0005],
    ] as const) {
      expect(parseAs(text, display)).toBe(expected);
      expect(parseAs(text + 'Z', display)).toBe(expected);
      expect(parseAs(text + '+00:01', display)).toBeCloseTo(expected - 60, 12);
    }
  });

  it('reads a locale\'s numeric dates in its own order', () => {
    const d = instant({ fields: { year: 'numeric', month: '2-digit', day: '2-digit' }, timeZone: 'UTC' });
    expect(present(tag(at, d), undefined, { locale: 'en-GB' }).text).toBe('26/11/2026');
    expect(parseAs('26/11/2026', d, { locale: 'en-GB' })).toBe(Date.UTC(2026, 10, 26) / 1000);
    expect(parseAs('11/26/2026', d, { locale: 'en-US' })).toBe(Date.UTC(2026, 10, 26) / 1000);
    expect(parseAs('26/11/2026', d, { locale: 'en-US' })).toBeNaN();
  });

  it('reads back in every locale and style it writes', () => {
    const styles: InstantDisplay[] = [
      instant({ timeZone: 'Europe/Berlin' }),
      instant({ fields: { dateStyle: 'full', timeStyle: 'medium' }, timeZone: 'America/New_York' }),
      instant({ fields: { dateStyle: 'short', timeStyle: 'short' }, timeZone: 'UTC' }),
      instant({ fields: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }, timeZone: 'UTC' }),
    ];
    for (const locale of ['en-US', 'en-GB', 'de-DE', 'fr-FR', 'ja-JP', 'ar-EG', 'hi-IN', 'ko-KR']) {
      for (const d of styles) expect(roundTrip(at, d, locale), `${locale} ${JSON.stringify(d.fields)}`).toBe(at);
    }
  });

  it('takes a time-only text\'s date from the origin', () => {
    const d = instant({ fields: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, timeZone: 'UTC', origin: Date.UTC(2026, 10, 26) });
    expect(parseAs('14:32', d)).toBe(14 * 3600 + 32 * 60);
  });

  it('refuses a time the zone\'s clock skips, and starts a date at its first instant', () => {
    const minute = (timeZone: string) => instant({ iso: 'minute', timeZone });
    const second = (timeZone: string) => instant({ iso: 'second', timeZone });
    expect(parseAs('2026-03-08 02:30', minute('America/New_York'))).toBeNaN();
    expect(parseAs('2026-03-08 03:30', minute('America/New_York'))).toBe(Date.UTC(2026, 2, 8, 7, 30) / 1000);
    expect(parseAs('2026-11-01 01:30', minute('America/New_York'))).toBe(Date.UTC(2026, 10, 1, 5, 30) / 1000);
    // The earlier of a repeated hour east of UTC too, where the offset in force at the wall time is the later one.
    expect(parseAs('2026-10-25 02:30', minute('Europe/Berlin'))).toBe(Date.UTC(2026, 9, 25, 0, 30) / 1000);
    expect(parseAs('2026-10-25 02:30:00', second('Europe/Berlin'))).toBe(Date.UTC(2026, 9, 25, 0, 30) / 1000);
    // São Paulo went from midnight straight to 01:00, and Samoa skipped the whole of 30 December.
    expect(parseAs('2018-11-04', minute('America/Sao_Paulo'))).toBe(Date.UTC(2018, 10, 4, 3) / 1000);
    expect(parseAs('2018-11-04 00:30', minute('America/Sao_Paulo'))).toBeNaN();
    expect(parseAs('2011-12-30', minute('Pacific/Apia'))).toBeNaN();
  });

  it('refuses an offset, or a named date, that does not exist', () => {
    const d = instant({ timeZone: 'UTC' });
    for (const text of [
      '2026-11-26T14:32+01:60', '2026-11-26T14:32+24:00', 'Thu Nov 26 2026 09:32:00 GMT-0560',
      'Tue Nov 31 2026 09:32:00 GMT-0500', 'Fri Nov 26 2026 09:32:00 GMT-0500',
    ]) expect(parseAs(text, d), text).toBeNaN();
  });

  it('refuses a date that does not exist', () => {
    expect(parseAs('2026-11-31 10:00', instant({ iso: 'minute', timeZone: 'UTC' }))).toBeNaN();
    expect(parseAs('2026-11-26 25:00', instant({ iso: 'minute', timeZone: 'UTC' }))).toBeNaN();
  });

  it('reads 24:00 as the midnight that ends its date', () => {
    const d = instant({ iso: 'second', timeZone: 'America/New_York' });
    const next = Date.UTC(2027, 0, 1) / 1000;
    expect(parseAs('2026-12-31T24:00:00Z', d)).toBe(next);
    expect(parseAs('2026-12-31T24:00+01:00', d)).toBe(next - 3600);
    for (const text of ['2026-12-31 24:00', '2026-12-31 24:00:00.000']) expect(parseAs(text, d), text).toBe(next + 5 * 3600);
    for (const text of ['2026-12-31T24:01Z', '2026-12-31T24:00:00.5Z', '2026-11-31T24:00Z']) expect(parseAs(text, d), text).toBeNaN();
  });
});
