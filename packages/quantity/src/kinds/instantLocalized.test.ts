import { describe, expect, it } from 'vitest';
import { instant, parseAs, present, tag, type InstantDisplay } from '../index';

const en = { locale: 'en-US', unit: 'ms' };
const NY = 'America/New_York';

type Fields = NonNullable<InstantDisplay['fields']>;

/** The instant `text` reads as in `en-US`, as ISO text, or NaN. */
function read(text: string, fields: Fields, timeZone = 'UTC', origin = 0): string | number {
  const ms = parseAs(text, instant({ fields, timeZone, origin }), en) + origin;
  return Number.isNaN(ms) ? ms : new Date(ms).toISOString().replace(':00.000Z', 'Z');
}

const medium: Fields = { dateStyle: 'medium', timeStyle: 'short' };
const clock24 = (hourCycle: 'h23' | 'h24'): Fields =>
  ({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle });

describe('an instant read in its locale\'s own form', () => {
  it('is the repeated hour the zone\'s name picks, and the earlier one in New York where none shows', () => {
    const zoned: Fields = { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
    expect(read('Nov 1, 2026, 1:30 AM EDT', zoned, NY)).toBe('2026-11-01T05:30Z');
    expect(read('Nov 1, 2026, 1:30 AM EST', zoned, NY)).toBe('2026-11-01T06:30Z');
    expect(read('Nov 1, 2026, 1:30 AM PST', zoned, NY)).toBeNaN();
    expect(read('Nov 1, 2026, 1:30 AM', medium, NY)).toBe('2026-11-01T05:30Z');
    expect(read('Mar 8, 2026, 2:30 AM', medium, NY)).toBeNaN();
    expect(read('Oct 25, 2026, 2:30 AM', medium, 'Europe/Berlin')).toBe('2026-10-25T00:30Z');
  });

  it('finds a leap day in a named era without a year', () => {
    const fields: Fields = { era: 'short', month: 'long', day: 'numeric' };
    expect(read('February 29 AD', fields, 'UTC', Date.UTC(-1, 0, 1))).toBe('0004-02-29T00:00Z');
    expect(read('February 29 BC', fields, 'UTC', Date.UTC(2026, 0, 1))).toBe('0000-02-29T00:00Z');
  });

  it('reads an hour with no minute when a clock change skips its start', () => {
    const fields: Fields = { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', hourCycle: 'h23', second: 'numeric' };
    const timeZone = 'Australia/Lord_Howe';
    const display = instant({ fields, timeZone });
    const text = present(tag(Date.parse('2026-10-03T15:45:10Z'), display, 'ms'), undefined, en).text;
    expect(read(text, fields, timeZone)).toBe('2026-10-03T15:30:10.000Z');
  });

  it('reads the displayed flexible day period when the minute is omitted', () => {
    const display = instant({ timeZone: 'UTC', fields: { hour: 'numeric', hour12: true, dayPeriod: 'long' } });
    const text = present(tag(Date.UTC(1970, 0, 1, 12, 30), display, 'ms'), undefined, en).text;
    const value = parseAs(text, display, en);
    expect(present(tag(value, display, 'ms'), undefined, en).text).toBe(text);
  });

  it('rejects excess nonzero fraction digits in localized text', () => {
    const display = instant({ timeZone: 'UTC', fields: { second: 'numeric', fractionalSecondDigits: 3 } });
    const text = present(tag(123, display, 'ms'), undefined, en).text;
    expect(parseAs(text.replace('123', '1239'), display, en)).toBeNaN();
    expect(parseAs(text.replace('123', '1230'), display, en)).toBe(123);
  });

  it('holds only an hour the clock has', () => {
    expect(read('Nov 26, 2026, 02:32 pm', medium)).toBe('2026-11-26T14:32Z');
    expect(read('Nov 26, 2026, 12:32 AM', medium)).toBe('2026-11-26T00:32Z');
    for (const time of ['25:32 PM', '13:32 PM', '0:32 AM', '2:60 PM']) expect(read(`Nov 26, 2026, ${time}`, medium), time).toBeNaN();
    expect(read('11/26/2026, 24:30', clock24('h23'))).toBeNaN();
    expect(read('11/26/2026, 24:30', clock24('h24'))).toBe('2026-11-26T00:30Z');
  });

  it('reads every flexible day period', () => {
    const long: Fields = { hour: 'numeric', minute: '2-digit', hour12: true, dayPeriod: 'long' };
    expect(read('9:30 in the morning', long)).toBe('1970-01-01T09:30Z');
    expect(read('12:00 noon', long)).toBe('1970-01-01T12:00Z');
    expect(read('9:30 at night', long)).toBe('1970-01-01T21:30Z');
  });

  it('refuses a narrow month that several share, unless the rest of the date settles it', () => {
    const narrow: Fields = { year: 'numeric', month: 'narrow', day: 'numeric' };
    expect(read('M 15, 2026', narrow)).toBeNaN();
    expect(read('D 15, 2026', narrow)).toBe('2026-12-15T00:00Z');
    expect(read('Thursday, J 15, 2026', { ...narrow, weekday: 'long' })).toBe('2026-01-15T00:00Z');
  });

  it('reads the digits its fields ask for, and Latin ones', () => {
    const arab: Fields = { year: 'numeric', month: 'numeric', day: 'numeric', numberingSystem: 'arab' };
    expect(read('١١/٢٦/٢٠٢٦', arab)).toBe('2026-11-26T00:00Z');
    expect(read('11/26/2026', arab)).toBe('2026-11-26T00:00Z');
  });

  it('refuses a weekday the date does not fall on', () => {
    expect(read('Thursday, November 26, 2026', { dateStyle: 'full' })).toBe('2026-11-26T00:00Z');
    expect(read('Friday, November 26, 2026', { dateStyle: 'full' })).toBeNaN();
  });

  it('takes a field it does not show from the origin, or the nearest place after it that agrees', () => {
    const jan31 = Date.UTC(2026, 0, 31);
    expect(read('February 2026', { month: 'long', year: 'numeric' }, 'UTC', jan31)).toBe('2026-02-28T00:00Z');
    expect(read('Saturday', { weekday: 'long' }, 'UTC', jan31)).toBe('2026-01-31T00:00Z');
    expect(read('Tuesday', { weekday: 'long' }, 'UTC', jan31)).toBe('2026-02-03T00:00Z');
    expect(read('Fri, Nov 26', { weekday: 'short', month: 'short', day: 'numeric' }, 'UTC', jan31)).toBe('2027-11-26T00:00Z');
    expect(read('Nov 4, 2018', { dateStyle: 'medium' }, 'America/Sao_Paulo')).toBe('2018-11-04T03:00Z');
  });

  it('takes the era it does not show from the origin', () => {
    const bc100 = new Date('-000099-01-01T00:00Z').getTime();
    const date: Fields = { year: 'numeric', month: 'long', day: 'numeric' };
    expect(read('January 1, 100', date, 'UTC', bc100)).toBe('-000099-01-01T00:00Z');
    expect(read('March 5, 44', date, 'UTC', bc100)).toBe('-000043-03-05T00:00Z');
    expect(read('January 1, 100 AD', { ...date, era: 'short' }, 'UTC', bc100)).toBe('0100-01-01T00:00Z');
    expect(read('January 1, 100', date)).toBe('0100-01-01T00:00Z');
  });

  it('finds a zone name the zone had taken up only long after the origin', () => {
    expect(read('10:07:13 AM GMT+5:45', { timeStyle: 'long' }, 'Asia/Kathmandu')).toMatch(/T04:22:13/);
  });
});

describe('an instant\'s words typed in capitals', () => {
  const long = instant({ fields: { dateStyle: 'full' }, timeZone: 'UTC' });

  it.each(['tr-TR', 'az-AZ', 'lt-LT', 'el-GR', 'de-DE', 'en-US', 'ru-RU', 'hy-AM', 'tr-TR-u-ca-islamic-umalqura'])(
    'read as the same date in %s, by its own capitals, plain ones, or lowercase', (locale) => {
      for (let month = 0; month < 12; month++) {
        const at = Date.UTC(2026, month, 5 + month);
        const text = present(tag(at, long, 'ms'), undefined, { locale }).text;
        for (const typed of [text.toLocaleUpperCase(locale), text.toUpperCase(), text.toLocaleLowerCase(locale)]) {
          expect(parseAs(typed, long, { locale, unit: 'ms' }), typed).toBe(at);
        }
      }
    });
});

describe('an instant\'s own text', () => {
  const zones = [NY, 'Europe/Berlin', 'Australia/Lord_Howe'];
  const locales = ['en-US', 'de-DE', 'ja-JP', 'ar-EG', 'he-IL'];
  // Either side of each zone's clock changes, and an ordinary afternoon.
  const instants = [
    Date.UTC(2026, 2, 8, 6, 45), Date.UTC(2026, 2, 8, 7, 15), Date.UTC(2026, 10, 1, 5, 45), Date.UTC(2026, 10, 1, 6, 15),
    Date.UTC(2026, 9, 25, 0, 45), Date.UTC(2026, 9, 25, 1, 15), Date.UTC(2026, 3, 4, 15, 15),
    Date.UTC(2026, 10, 26, 14, 32),
  ];
  const names = ['narrow', 'short', 'long'] as const;
  const displays: Fields[] = [
    ...names.map((name): Fields => ({ weekday: name, month: name === 'narrow' ? 'short' : name, day: 'numeric', hour: 'numeric', minute: '2-digit' })),
    ...names.map((dayPeriod): Fields => ({ hour: 'numeric', minute: '2-digit', hourCycle: 'h12', dayPeriod })),
    ...(['h11', 'h12', 'h23', 'h24'] as const).map((hourCycle): Fields => ({ dateStyle: 'medium', timeStyle: 'long', hourCycle })),
    { year: 'numeric', month: 'long' },
    { weekday: 'long' },
    { year: '2-digit', month: 'numeric', day: 'numeric', timeZoneName: 'short' },
  ];

  it.each(locales)('reads back as an instant that shows the same, in %s', (locale) => {
    for (const timeZone of zones) for (const fields of displays) for (const at of instants) {
      const display = instant({ fields, timeZone, origin: Date.UTC(2026, 0, 31) });
      const shown = (ms: number) => present(tag(ms, display, 'ms'), undefined, { locale }).text;
      const text = shown(at - display.origin!);
      expect(shown(parseAs(text, display, { locale, unit: 'ms' })), `${timeZone} ${JSON.stringify(fields)}`).toBe(text);
    }
  });
});

describe('an instant written in a calendar other than the Gregorian', () => {
  /** The instant `text` reads as in `locale`, as ISO text, or NaN. */
  const readIn = (locale: string, text: string, fields: Fields, origin = 0): string | number => {
    const ms = parseAs(text, instant({ fields, timeZone: 'UTC', origin }), { locale, unit: 'ms' }) + origin;
    return Number.isNaN(ms) ? ms : new Date(ms).toISOString().replace(':00.000Z', 'Z');
  };

  it('reads the Buddhist years th-TH writes by default, two-digit ones too', () => {
    // Written by the platform, whose spacing differs between ICU releases.
    const written = (fields: Fields): string =>
      present(tag(Date.UTC(2026, 10, 26, 14, 32), instant({ fields, timeZone: 'UTC' }), 'ms'), undefined, { locale: 'th-TH' }).text;
    expect(written(medium)).toContain('2569');
    expect(readIn('th-TH', written(medium), medium)).toBe('2026-11-26T14:32Z');
    expect(written({ dateStyle: 'short' })).toMatch(/\/69$/);
    expect(readIn('th-TH', written({ dateStyle: 'short' }), { dateStyle: 'short' })).toBe('2026-11-26T00:00Z');
  });

  it('reads a Japanese era\'s first year, spelled 元, on the day it starts', () => {
    const long: Fields = { dateStyle: 'long' };
    const ja = 'ja-JP-u-ca-japanese';
    expect(readIn(ja, '昭和64年1月7日', long)).toBe('1989-01-07T00:00Z');
    expect(readIn(ja, '平成元年1月8日', long)).toBe('1989-01-08T00:00Z');
    expect(readIn(ja, '昭和64年1月8日', long)).toBeNaN();
    expect(readIn(ja, '平成40年1月8日', long)).toBeNaN();
    expect(readIn(ja, 'R8/11/26', { dateStyle: 'short' })).toBe('2026-11-26T00:00Z');
  });

  it.each([
    ['th-TH', '26/11/6925692569', { year: 'numeric', month: 'numeric', day: 'numeric' }],
    ['en-US-u-ca-hebrew', '5 Nisan 57845784', { dateStyle: 'medium' }],
    ['ja-JP-u-ca-japanese', '令和88888888年11月26日', { dateStyle: 'long' }],
    ['en-US', '11/26/2026000, 2:32 PM UTC', { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }],
    ['en-US', '11/26/20262026202620262026', { year: 'numeric', month: 'numeric', day: 'numeric' }],
  ] satisfies [string, string, Fields][])('is NaN for a year past any date, in %s: %s', (locale, text, fields) => {
    expect(readIn(locale, text, fields)).toBeNaN();
  });

  it('resolves two-digit Japanese years in their own era', () => {
    const fields: Fields = { year: '2-digit', month: 'numeric', day: 'numeric' };
    const display = instant({ fields, timeZone: 'UTC' });
    const options = { locale: 'ja-JP-u-ca-japanese', unit: 'ms' };
    for (const value of [Date.UTC(1989, 0, 7), Date.UTC(2026, 0, 1)]) {
      const text = present(tag(value, display, 'ms'), undefined, options).text;
      expect(parseAs(text, display, options), text).toBe(value);
    }
  });

  it('reads back historical dates across Japanese eras', () => {
    const display = instant({ fields: { dateStyle: 'long' }, timeZone: 'UTC' });
    const options = { locale: 'ja-JP-u-ca-japanese', unit: 'ms' };
    for (const date of ['1510-07-01', '1653-07-01', '1795-07-01', '1864-07-01', '1865-06-01']) {
      const value = Date.parse(date);
      const text = present(tag(value, display, 'ms'), undefined, options).text;
      expect(parseAs(text, display, options), text).toBe(value);
    }
  });

  it('reads a year close to the last a date reaches', () => {
    const numeric: Fields = { year: 'numeric', month: 'numeric', day: 'numeric' };
    const written = (ms: number): string => present(tag(ms, instant({ fields: numeric, timeZone: 'UTC' }), 'ms'), undefined, { locale: 'th-TH' }).text;
    for (const day of [Date.UTC(275_760, 0, 5), Date.UTC(275_700, 5, 1), Date.UTC(275_760, 8, 13)]) {
      expect(new Date(readIn('th-TH', written(day), numeric)).getTime(), written(day)).toBe(day);
    }
  });

  it('refuses a narrow month or weekday that several share, unless the rest of the date settles it', () => {
    const be = 'en-US-u-ca-buddhist';
    const narrow: Fields = { year: 'numeric', month: 'narrow', day: 'numeric' };
    const written = (fields: Fields, day: string): string =>
      present(tag(Date.parse(day), instant({ fields, timeZone: 'UTC' }), 'ms'), undefined, { locale: be }).text;
    const back = (fields: Fields, day: string, origin = 0): string | number => readIn(be, written(fields, day), fields, origin);
    expect(back(narrow, '2026-03-15')).toBeNaN();
    expect(back(narrow, '2026-12-15')).toBe('2026-12-15T00:00Z');
    expect(back({ ...narrow, weekday: 'long' }, '2026-05-15')).toBe('2026-05-15T00:00Z');
    expect(back({ month: 'narrow', day: 'numeric' }, '2026-03-15')).toBeNaN();
    expect(back({ month: 'narrow', day: 'numeric' }, '2026-12-15', Date.parse('2026-02-01'))).toBe('2026-12-15T00:00Z');
    expect(back({ month: 'long', year: 'numeric', weekday: 'narrow' }, '2026-05-05')).toBeNaN();
    expect(back({ month: 'long', year: 'numeric', weekday: 'narrow' }, '2026-05-06')).toBe('2026-05-06T00:00Z');
  });

  it('reads a leap month only in a year that has it', () => {
    const he = 'en-US-u-ca-hebrew';
    expect(readIn(he, '5 Adar II 5784', { dateStyle: 'medium' })).toBe('2024-03-15T00:00Z');
    expect(readIn(he, '5 Adar II 5785', { dateStyle: 'medium' })).toBeNaN();
    expect(readIn('zh-CN-u-ca-chinese', '2025乙巳年闰六月初八', { dateStyle: 'long' })).toBe('2025-08-01T00:00Z');
    expect(readIn('zh-CN-u-ca-chinese', '2024甲辰年闰六月初八', { dateStyle: 'long' })).toBeNaN();
  });

  it.each([
    ['hebrew', '2024-04-23', '2025-04-13', '15 Nisan'],
    ['hebrew', '2025-04-13', '2024-04-23', '15 Nisan'],
    ['hebrew', '2024-02-14', '2025-03-05', '5 Adar I, which 5785 has only as Adar'],
    ['hebrew', '2025-03-05', '2024-03-15', '5 Adar, which 5784 has as Adar II'],
    ['chinese', '2025-08-01', '2026-07-21', '8 of the leap sixth month, which 2026 has only as the sixth'],
    ['chinese', '2025-10-13', '2026-10-02', '22 of the eighth month'],
    ['japanese', '2018-03-10', '2019-05-10', '10 March, which Reiwa 1 begins after'],
  ])('moves a year-only %s text to the origin\'s own month: %s to %s, %s', (calendar, from, to) => {
    const locale = `en-US-u-ca-${calendar}`;
    const display = instant({ fields: { year: 'numeric' }, timeZone: 'UTC' });
    const text = present(tag(Date.parse(to), display, 'ms'), undefined, { locale }).text;
    expect(readIn(locale, text, { year: 'numeric' }, Date.parse(from))).toBe(`${to}T00:00Z`);
  });

  it('reads a year written in letters, and a year named only by its place in a cycle', () => {
    expect(readIn('he-IL-u-ca-hebrew', 'ט״ז בכסלו תשפ״ז', { dateStyle: 'long' })).toBe('2026-11-26T00:00Z');
    expect(readIn('ko-KR-u-ca-dangi', '기해년 1월 3일', { dateStyle: 'long' })).toBe('2019-02-07T00:00Z');
  });

  it.each([
    'th-TH', 'th-TH-u-nu-thai', 'fa-IR', 'ja-JP-u-ca-japanese', 'zh-CN-u-ca-chinese', 'he-IL-u-ca-hebrew',
    'ar-SA-u-ca-islamic-umalqura', 'en-US-u-ca-ethiopic', 'zh-TW-u-ca-roc', 'ko-KR-u-ca-dangi',
  ])('reads back as an instant that shows the same, in %s', (locale) => {
    const displays: Fields[] = [medium, { dateStyle: 'full' }, { dateStyle: 'short' }, { year: 'numeric', month: 'long' }, { month: 'short', day: 'numeric' }];
    const instants = [Date.UTC(1931, 6, 4, 3, 7), Date.UTC(1989, 0, 7, 23, 59), Date.UTC(2019, 4, 1), Date.UTC(2024, 2, 15, 9, 30), Date.UTC(2026, 10, 26, 14, 32)];
    for (const fields of displays) for (const at of instants) {
      const display = instant({ fields, timeZone: NY, origin: Date.UTC(2026, 0, 31) });
      const shown = (ms: number) => present(tag(ms, display, 'ms'), undefined, { locale }).text;
      const text = shown(at - display.origin!);
      expect(shown(parseAs(text, display, { locale, unit: 'ms' })), `${JSON.stringify(fields)} ${text}`).toBe(text);
    }
  });
});
