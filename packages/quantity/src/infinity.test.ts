import { describe, expect, it } from 'vitest';
import { decimal } from './kinds/plain';
import { parseAs, present } from './present';
import { withInfinity } from './quantity';

describe('reading an infinity word back', () => {
  it('reads a word written with spaces around it as the text it shows', () => {
    const d = withInfinity(decimal(), ' never ');
    expect(parseAs(present(Infinity, d).text, d)).toBe(Infinity);
  });

  it('reads a minus infinity Intl writes with a bidi mark before its sign', () => {
    expect(parseAs((-Infinity).toLocaleString('ar-EG'), decimal(), { locale: 'ar-EG' })).toBe(-Infinity);
    expect(parseAs('‏-inf', decimal())).toBe(-Infinity);
  });

  it('reads each sign\'s word by the locale\'s own case before English case', () => {
    const d = withInfinity(decimal(), { text: 'ISI', negative: 'isi' });
    expect(parseAs('isi', d, { locale: 'tr-TR' })).toBe(-Infinity);
    expect(parseAs('ISI', d, { locale: 'tr-TR' })).toBe(Infinity);
    expect(parseAs('ısı', d, { locale: 'tr-TR' })).toBe(Infinity);
  });

  it('reads the word shown for a sign before a spoken word of the other sign', () => {
    const d = withInfinity(decimal(), { text: 'uncapped', spoken: 'infinity', negative: 'Infinity' });
    expect(parseAs(present(-Infinity, d).text, d)).toBe(-Infinity);
    expect(parseAs('infinity', d)).toBe(Infinity);
    expect(parseAs('uncapped', d)).toBe(Infinity);
  });
});
