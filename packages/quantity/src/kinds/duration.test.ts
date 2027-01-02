import { describe, expect, it } from 'vitest';
import { parseAs, present } from '../present';
import { tag } from '../quantity';
import { registerUnit, unitRegistry } from '../catalog';
import { duration } from './duration';
import { msPer, timeUnitMs } from './time';
import { bytes } from './measure';

const shown = (value: number, places: number, unit?: string) => {
  const p = present(unit === undefined ? value : tag(value, duration({ places }), unit), duration({ places }));
  return [p.text, p.spoken];
};

describe('duration scales and splits in decimal', () => {
  it('rounds a half-second tie in minutes as it does in seconds', () => {
    expect(shown(1.025, 0, 'min')).toEqual(shown(61.5, 0));
    expect(shown(61.5, 0)).toEqual(['1:02', '1 minute, 2 seconds']);
    expect(shown(-1.025, 0, 'min')).toEqual(['−1:02', 'minus 1 minute, 2 seconds']);
  });

  it('keeps the seconds left after the minutes exact at any precision', () => {
    expect(shown(60.1, 16)).toEqual(['1:00.1000000000000000', '1 minute, 0.1 seconds']);
    expect(shown(-60.1, 16)).toEqual(['−1:00.1000000000000000', 'minus 1 minute, 0.1 seconds']);
  });

  it('carries a rounded-up second into the next minute and hour', () => {
    expect(shown(59.5, 0)).toEqual(['1:00', '1 minute']);
    expect(shown(3599.995, 2)).toEqual(['1:00:00.00', '1 hour']);
    expect(shown(0.9999, 2, 'h')).toEqual(['59:59.64', '59 minutes, 59.64 seconds']);
  });
});

describe('duration reads one grammar of time units', () => {
  const read = (text: string, locale = 'en-US') => parseAs(text, duration(), { locale });

  it.each([
    ['ms', 0.001], ['millisecond', 0.001], ['s', 1], ['second', 1], ['min', 60], ['minute', 60], ['m', 60],
    ['h', 3600], ['hour', 3600], ['d', 86_400], ['day', 86_400],
  ])('reads %s', (name, seconds) => {
    expect(read(`2${name}`)).toBe(2 * seconds);
    expect(read(`2 ${name.toUpperCase()}`)).toBe(2 * seconds);
  });

  it('reads fractional seconds after any minute spelling in either decimal mark', () => {
    for (const minute of ['1m', '1min', '1 minute']) {
      expect(read(`${minute} 0.005s`, 'de-DE'), minute).toBe(60.005);
      expect(read(`${minute} 0,005s`, 'de-DE'), minute).toBe(60.005);
    }
    expect(read('1d 2h')).toBe(93_600);
    expect(read('1H 1M 0.005S')).toBe(3660.005);
  });

  it('reads an alias registered for a time unit', () => {
    const release = registerUnit({ name: 'minute', symbol: { text: 'min', aliases: ['mins'] }, intl: 'minute' });
    try {
      expect(read('2 mins 3s')).toBe(123);
    } finally {
      release();
    }
  });

  it('takes the unit spelled in its exact case over another that differs only in case', () => {
    const releases = [
      registerUnit({ name: 'second', symbol: { text: 's', aliases: ['H', 'MN'] }, intl: 'second' }),
      registerUnit({ name: 'minute', symbol: { text: 'min', aliases: ['mn'] }, intl: 'minute' }),
    ];
    try {
      expect(read('2h')).toBe(7200);
      expect(read('2H')).toBe(2);
      expect(read('2mn')).toBe(120);
      expect(read('2MN')).toBe(2);
      expect(read('1M')).toBe(60);
    } finally {
      for (const release of releases) release();
    }
    expect(read('2H')).toBe(7200);
  });

  it.each([
    ['1.001s', 'ms', 1001], ['1.001', 'ms', 1001], ['0:01.001', 'ms', 1001], ['-0:01.001', 'ms', -1001],
    ['0.1min', 'min', 0.1], ['6s', 'min', 0.1], ['1h 6m', 'h', 1.1],
  ])('reads %s in %s to the nearest number', (text, unit, value) => {
    expect(parseAs(text, duration(), { unit })).toBe(value);
  });

  it('never reads a length as a time', () => {
    expect(read('5 meter')).toBeNaN();
    expect(read('5 metre')).toBeNaN();
  });

  it('takes one leading sign over every term and rejects a sign inside', () => {
    expect(read('-1m 30s')).toBe(-90);
    expect(read('1m -30s')).toBeNaN();
    expect(read('1m 30')).toBeNaN();
    expect(read('90')).toBe(90);
  });
});

describe('a duration or byte count speaks its own units', () => {
  it('whatever unit is registered over their symbols', () => {
    const releases = ['s', 'min', 'h', 'MB', 'MiB'].map((symbol) =>
      registerUnit({ name: `step-${symbol}`, symbol, spoken: ['step', 'steps'] }));
    try {
      expect(shown(3750, 0)[1]).toBe('1 hour, 2 minutes, 30 seconds');
      expect(present(2e6, bytes()).spoken).toBe('2 megabytes');
      expect(present(2 * 1024 ** 2, bytes({ base: 1024 })).spoken).toBe('2 mebibytes');
    } finally {
      for (const release of releases) release();
    }
  });

  it('in the names a unit registered in place of one gives', () => {
    const release = registerUnit({ name: 'second', symbol: 's', spoken: ['sec', 'secs'] });
    try {
      expect(shown(30, 0)[1]).toBe('30 secs');
    } finally {
      release();
    }
  });
});

it('reads live time aliases with the same precedence as duration tags', ({ onTestFinished }) => {
  onTestFinished(registerUnit({ name: 'second', symbol: { text: 's', aliases: ['h'] } }));
  onTestFinished(registerUnit({ name: 'minute', symbol: 'mins' }));
  onTestFinished(registerUnit({ name: 'angle-minute', symbol: 'amin', compact: 'minute' }));
  const display = duration({ style: 'units' });
  expect(parseAs(present(7200, display).text, display)).toBe(7200);
  expect(parseAs('2mins', display)).toBe(120);
  for (const { key, value } of unitRegistry.entries()) {
    if (key !== 'm' && (timeUnitMs(key) !== undefined || timeUnitMs(value.name) !== undefined)) {
      expect(parseAs(`2${key}`, display), key).toBe(2 * msPer(key) / 1000);
    }
  }
});
