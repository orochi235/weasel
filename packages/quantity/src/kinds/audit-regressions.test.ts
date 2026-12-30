import { expect, it } from 'vitest';
import * as quantity from '../index';

const { parseAs, present } = quantity;

it('reads the displayed unit alongside alternative inputs', () => {
  const display = quantity.unit('mm', { accepts: { cm: 10 } });
  expect(parseAs(present(12, display).text, display)).toBe(12);
  expect(parseAs('2cm', display)).toBe(20);
  expect(parseAs('5ft 3in', quantity.unit('ft', { accepts: { ft: 12, in: 1 } }))).toBe(63);
});

it('rounds decimal duration ties and carries into the next minute', () => {
  const display = quantity.duration({ places: 2 });
  expect(present(1.005, display).text).toBe('0:01.01');
  expect(present(-59.995, display).text).toBe('−1:00.00');
});

it('promotes units when decimal rounding reaches the next magnitude', () => {
  expect(present(999999.99995, quantity.bytes({ places: 7 })).text).toBe('1 MB');
  expect(present(999.99999995, quantity.compact({ places: 7 })).text).toBe('1.00K');
});

it('reads fractional duration units in either case', () => {
  expect(parseAs('1H 1M 0.005S', quantity.duration(), { locale: 'de-DE' })).toBe(3660.005);
});

it('uses English ordinal suffixes regardless of locale tag case', () => {
  expect(present(22, quantity.ordinal(), { locale: 'EN-US' }).text).toBe('22nd');
});

it('shares localized percent parsing between percent and zoom', () => {
  for (const display of [quantity.percent(), quantity.zoom()]) {
    expect(parseAs('%150', display, { locale: 'tr-TR' })).toBe(1.5);
    expect(parseAs('%25%', display)).toBeNaN();
  }
});

it('reads a signed power with an implicit mantissa', () => {
  const display = quantity.scientific();
  expect(parseAs('−10³', display)).toBe(-1000);
  expect(parseAs('+10^−3', display)).toBe(0.001);
});

it('keeps negative scientific values negative in Arabic MathML', () => {
  expect(present(-1200, quantity.scientific(), { locale: 'ar-EG' }).mathml)
    .toContain('<mo>−</mo><mn>١٫٢٠</mn>');
});

it('applies a constant to the fractional term of a mixed number', () => {
  const display = quantity.fraction({ of: 'π' });
  expect(parseAs('1 1/2π', display)).toBeCloseTo(1 + Math.PI / 2);
  expect(parseAs('−1¹⁄₂π', display)).toBeCloseTo(-(1 + Math.PI / 2));
});

it('reads localized exponents in fractions counted in e', () => {
  expect(parseAs('١e٣', quantity.fraction({ of: 'e' }), { locale: 'ar-EG' })).toBe(1000);
});

it('speaks the minus sign in the readout language', () => {
  const locale = { locale: 'fr' };
  expect(present(-1.5, quantity.decimal(), locale).spoken).toBe('moins 1,5');
  expect(present(-1, quantity.integer(), locale).spoken).toBe('moins 1');
  expect(present(-1500, quantity.compact(), locale).spoken).toMatch(/^moins /);
});

it('speaks a custom unit without spoken names by its symbol', () => {
  const release = quantity.registerUnit({ name: 'widget', symbol: { text: 'wdg', aliases: ['widgets'] } });
  try {
    for (const name of ['widget', 'wdg', 'widgets']) {
      expect(present(12, quantity.unit(name)).spoken).toBe('12 wdg');
    }
    expect(present(2, quantity.unit('em')).spoken).toBe('2 em');
    expect(present(2, quantity.unit('unknown')).spoken).toBe('2 unknown');
  } finally {
    release();
  }
});

it('rounds tagged and untagged half bytes alike', () => {
  for (const base of [1000, 1024] as const) {
    const display = quantity.bytes({ base });
    for (const sign of [1, -1]) {
      const tagged = present(quantity.tag(sign * 0.5005, display, 'kB'));
      const untagged = present(sign * 500.5, display);
      expect(tagged.text).toBe(untagged.text);
      expect(tagged.spoken).toBe(untagged.spoken);
    }
  }
});

it('reads live byte symbols and keeps the standard symbols available', () => {
  const display = quantity.bytes();
  const release = quantity.registerUnit({ name: 'megabyte', symbol: 'Mo' });
  const releaseForeign = quantity.registerUnit({ name: 'foreign', symbol: { text: 'MB', aliases: ['foreign-byte'] } });
  try {
    expect(parseAs('2 Mo', display)).toBe(2_000_000);
    expect(parseAs('2 Mo', display, { unit: 'Mo' })).toBe(2);
    expect(parseAs('2 MB', display)).toBe(2_000_000);
    expect(parseAs('2 foreign-byte', display)).toBeNaN();
  } finally {
    releaseForeign();
    release();
  }
  expect(parseAs('2 Mo', display)).toBeNaN();
  expect(parseAs('2 MB', display)).toBe(2_000_000);
});

it('parses percentages at their exact decimal scale', () => {
  const display = quantity.percent({ places: 2 });
  const tones = { stops: [{ from: 0, data: { color: 'blue' } }, { from: 0.0057, data: { color: 'red' } }] };
  const shown = present(0.0057, display).text;
  expect(quantity.toneAt(tones, parseAs(shown, display))?.color).toBe('red');
  for (let hundredths = -100; hundredths <= 100; hundredths++) {
    const text = (hundredths / 100).toFixed(2);
    expect(parseAs(`${text}%`, display)).toBe(Number(`${text}e-2`));
  }
});

it('reads an explicit superscript plus in scientific notation', () => {
  const display = quantity.scientific();
  expect(parseAs('1.23 × 10⁺⁶', display)).toBe(1230000);
  expect(parseAs('10⁺⁶', display)).toBe(1000000);
  expect(parseAs('−1.23 × 10⁺⁶', display)).toBe(-1230000);
  expect(parseAs('10⁺⁻⁶', display)).toBeNaN();
});

it('reads fractions around constant spellings that expand in lowercase', () => {
  const display = quantity.fraction({ of: { symbol: 'İ', value: 6, spoken: 'I' } });
  expect(parseAs('İ/2', display)).toBe(3);
  expect(parseAs('2İ', display)).toBe(12);
  expect(parseAs('İ 2', display)).toBe(12);
  expect(parseAs('i̇/2', display)).toBe(3);
});

it('reads scientific coefficients before a constant spelled e', () => {
  for (const of of ['e', { symbol: 'E', value: Math.E, spoken: 'e' }] as const) {
    const display = quantity.fraction({ of });
    expect(parseAs('1e-3e', display)).toBe(0.001 * Math.E);
    expect(parseAs('1e3E', display)).toBe(1000 * Math.E);
    expect(parseAs('1e-3e/2', display)).toBe(0.001 * Math.E / 2);
    expect(parseAs('1.e3', display)).toBe(1000);
  }
});

it('types ISO and localized instant options as exclusive', () => {
  // @ts-expect-error ISO output has no localized fields.
  const stored = quantity.instant({ iso: 'date', fields: { hour: '2-digit' }, timeZone: 'UTC' });
  expect(present(0, stored).text).toBe('1970-01-01');
});

it('rejects a year threshold even when supplied through a variable', () => {
  const thresholds = { month: 12, year: 10 };
  // @ts-expect-error Years have no next unit to take over.
  const stored = quantity.relative({ thresholds });
  expect(present(20 * 31556952, stored).text).toBe('in 20 yr.');
});

it('keeps exact relative boundaries when converting tagged values', () => {
  const display = quantity.relative({ thresholds: { second: 300 } });
  for (const sign of [1, -1]) {
    const minutes = quantity.tag(sign * 4.1, display, 'min');
    const seconds = quantity.tag(sign * 246, display, 's');
    expect(present(minutes).text).toBe(present(seconds).text);
    expect(present(minutes).spoken).toBe(present(seconds).spoken);
    expect(quantity.nextChangeFor(minutes, sign / 60)).toBeCloseTo(1);
    expect(quantity.nextChangeFor(minutes, -sign / 60)).toBeLessThan(1e-8);
  }
});

it('keeps native digits in unit names and reads native digits in numeric terms', () => {
  for (const [locale, five, two, three] of [
    ['ar-EG', '٥', '٢', '٣'],
    ['en-US-u-nu-mathbold', '𝟓', '𝟐', '𝟑'],
  ]) {
    const name = `و${two}`;
    const cm = `س${two}`;
    const display = quantity.unit(name, { accepts: { [cm]: 10 } });
    expect(present(5, display, { locale }).text).toBe(five + name);
    expect(parseAs(five + name, display, { locale })).toBe(5);
    expect(parseAs(five + name + three + cm, display, { locale })).toBe(35);
  }
});

it('reads magnitude suffixes on each term of a compound amount', () => {
  const display = quantity.unit('mm', { accepts: { cm: 10 } });
  expect(parseAs('1.2kmm 5cm', display)).toBe(1250);
  expect(parseAs('-5cm 1.2 K mm', display)).toBe(-1250);
  expect(parseAs('5cm 1.2e-1kmm', display)).toBe(170);
});

it('reads hour 24 in the active localized clock and honors explicit ISO syntax', () => {
  const display = quantity.instant({ timeZone: 'UTC', fields: { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h24' } });
  const options = { locale: 'sv-SE' };
  const start = Date.UTC(2026, 0, 1) / 1000;
  for (const value of [start, start + 30 * 60]) {
    expect(parseAs(present(value, display, options).text, display, options)).toBe(value);
  }
  expect(parseAs('2026-01-01T24:00', display, options)).toBe(start + 86400);
  expect(parseAs('2026-01-01 24:00Z', display, options)).toBe(start + 86400);
});

it('preserves a parsed instant when the tag counts in minutes', () => {
  const display = quantity.instant({ iso: 'second', timeZone: 'UTC' });
  for (const text of ['1970-01-01 00:00:02', '1969-12-31 23:59:58']) {
    const value = parseAs(text, display, { unit: 'min' });
    expect(present(quantity.tag(value, display, 'min')).text).toBe(text);
  }
});

it('wakes across the instant boundary in origin-relative units', () => {
  const origin = Date.UTC(2026, 0, 1);
  const display = quantity.instant({ iso: 'second', timeZone: 'UTC', origin });
  for (const [unit, scale] of [['ms', 1], ['s', 1000]] as const) {
    const from = quantity.tag((-origin - 500) / scale, display, unit);
    const rate = 1 / scale;
    const wait = quantity.nextChangeFor(from, rate);
    expect(wait).toBeCloseTo(499, 2);
    expect(present(quantity.retag(from, from.value + rate * wait)).text).toBe('1970-01-01 00:00:00');
  }
});

it('speaks multipliers and zoom factors in the readout language', () => {
  for (const display of [quantity.multiplier(), quantity.zoom()]) {
    expect(present(2.1, display, { locale: 'fr-FR' }).spoken).toBe('2,1 fois');
    expect(present(2.1, display, { locale: 'en-US' }).spoken).toBe('2.1 times');
    expect(present(2.1, display, { locale: 'fi-FI' }).spoken).toBe('2,1 times');
    expect(present(2.1, display, { locale: 'ja-JP' }).spoken).toBe('2.1倍');
  }
  expect(present(-1, quantity.multiplier(), { locale: 'es' }).spoken).toBe('menos 1 vez');
});
