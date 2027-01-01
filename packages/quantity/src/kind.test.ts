import { describe, expect, it } from 'vitest';
import { intlParts, numberPart } from './kind';
import { MINUS_SIGN } from './number';
import { unit } from './kinds/measure';
import { present } from './present';

describe('numberPart', () => {
  it('writes the real minus sign where a currency symbol comes before it', () => {
    const { value } = numberPart(-12, 'nl-NL', { style: 'currency', currency: 'EUR' });
    expect(value).toContain(`${MINUS_SIGN}12`);
    expect(value).not.toContain('-');
  });

  it('writes the real minus sign in an exponent', () => {
    expect(numberPart(-0.001, 'en-US', { notation: 'scientific' }).value).toBe(`${MINUS_SIGN}1E${MINUS_SIGN}3`);
  });
});

describe('intlParts', () => {
  it('keeps a scientific exponent in the number run', () => {
    expect(intlParts(0.001, 'en-US', { notation: 'scientific' })).toEqual([{ type: 'number', value: `1E${MINUS_SIGN}3` }]);
  });

  it('keeps internal bidi marks in the number and leaves affix marks separate', () => {
    const locale = 'ar-EG';
    const scientific = intlParts(0.01, locale, { notation: 'scientific' });
    expect(scientific).toEqual([{ type: 'number', value: `١أس\u061c${MINUS_SIGN}٢` }]);
    const percent = intlParts(0.01, locale, { style: 'percent' });
    expect(percent.map(({ type }) => type)).toEqual(['number', 'percentSign', 'literal']);
    const currency = intlParts(1, locale, { style: 'currency', currency: 'EGP' });
    expect(currency.map(({ type }) => type)).toEqual(['literal', 'number', 'literal', 'currency', 'literal']);
  });
});

describe('plural', () => {
  it('picks the plural for an amount whose places past the third show', () => {
    expect(present(1.0001, unit('point', { places: 4 }), { locale: 'en-US' }).spoken).toBe('1.0001 points');
    expect(present(1, unit('point', { places: 4 }), { locale: 'en-US' }).spoken).toBe('1 point');
  });
});
