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

  it('settles a readable locale even when speech for it fails', ({ onTestFinished }) => {
    onTestFinished(registerDisplayKind({
      ...decimalKind,
      speak: (_value, _display, { locale }) => {
        if (locale.startsWith('de')) throw new Error('Speech unavailable');
        return '';
      },
    }));
    expect(fieldLocale('de-DE')).toBe('de-DE');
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

describe('fieldLocale asked for two locales from inside each other\'s probes', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A decimal kind that settles its own locale and formats a viewer's number, counting its calls. */
  const nesting = (format: typeof decimalKind.format) => {
    const count = { calls: 0 };
    const release = registerDisplayKind({
      ...decimalKind,
      format: (value, d, ctx) => {
        count.calls++;
        fieldLocale(ctx.locale);
        formatNumber(value);
        return format(value, d, ctx);
      },
    });
    return { count, release };
  };

  it('settles both without recursing', () => {
    vi.stubGlobal('navigator', { language: 'de-DE' });
    const { count, release } = nesting(decimalKind.format);
    try {
      expect(fieldLocale('de-DE')).toBe('de-DE');
      expect(fieldLocale('en-US')).toBe('en-US');
      expect(count.calls).toBeLessThan(2000);
    } finally {
      release();
    }
  });

  it('keeps nothing it settled under a tag that was then refused', () => {
    vi.stubGlobal('navigator', { language: 'de-DE' });
    // Unreadable in fr-FR for as long as de-DE is taken to be itself, which its own probes then refuse.
    const { release } = nesting((value, d, ctx) => {
      fieldLocale('fr-FR');
      const unreadable = ctx.locale.startsWith('de') || (ctx.locale === 'fr-FR' && fieldLocale('de-DE') === 'de-DE');
      return unreadable ? [{ type: 'number', value: 'x' }] : decimalKind.format(value, d, ctx);
    });
    try {
      expect(fieldLocale('de-DE')).toBe('en-US');
      expect(fieldLocale('fr-FR')).toBe('fr-FR');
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
