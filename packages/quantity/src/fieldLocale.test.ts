import { afterEach, describe, expect, it, vi } from 'vitest';
import { fieldLocale } from './fieldLocale';
import { defaultLocale, formatNumber } from './localized';
import { decimal, decimalKind } from './kinds/plain';
import { parseAs, registerDisplayKind } from './present';
import { qty } from './view';
import { LOCALES } from './pbt.fixture';

describe('fieldLocale', () => {
  it('keeps every locale whose numbers read back as shown, non-Latin digits included', () => {
    for (const locale of LOCALES) expect(fieldLocale(locale)).toBe(locale);
  });

  it('is en-US for no locale and for a tag Intl refuses', () => {
    expect(fieldLocale()).toBe('en-US');
    expect(fieldLocale('')).toBe('en-US');
    expect(fieldLocale('not a locale!')).toBe('en-US');
  });

  it('settles a locale again once a display kind it probed through is released', () => {
    const release = registerDisplayKind({ ...decimalKind, format: () => [{ type: 'number', value: 'x' }] });
    try {
      expect(fieldLocale('de-DE')).toBe('en-US');
    } finally {
      release();
    }
    expect(fieldLocale('de-DE')).toBe('de-DE');
  });
});

describe('fieldLocale asked again from inside its own probes', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('answers the tag under trial, so a decimal kind that formats a number settles without recursing', () => {
    vi.stubGlobal('navigator', { language: 'de-DE' });
    let calls = 0;
    const release = registerDisplayKind({
      ...decimalKind,
      format: (value, d, ctx) => {
        calls++;
        formatNumber(value);
        return decimalKind.format(value, d, ctx);
      },
    });
    try {
      expect(fieldLocale('de-DE')).toBe('de-DE');
      // A few texts per probe number and display: nothing re-entered the probes, which recursed to the stack's end.
      expect(calls).toBeLessThan(200);
      expect(qty(1500.5, decimal()).text).toBe('1.500,5');
    } finally {
      release();
    }
  });
});

describe('defaultLocale', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is the browser's language, and what a number shows and reads in when no locale is asked for", () => {
    vi.stubGlobal('navigator', { language: 'de-DE' });
    expect(defaultLocale()).toBe('de-DE');
    expect(qty(1500.5, decimal()).text).toBe('1.500,5');
    expect(parseAs('1.500,5', decimal())).toBe(1500.5);
  });

  it('is en-US where there is no browser', () => {
    vi.stubGlobal('navigator', undefined);
    expect(defaultLocale()).toBe('en-US');
  });
});
