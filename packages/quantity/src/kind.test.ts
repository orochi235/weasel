import { describe, expect, it } from 'vitest';
import { numberPart } from './kind';
import { MINUS_SIGN } from './number';

describe('numberPart', () => {
  it('writes the real minus sign where a currency symbol comes before it', () => {
    const { value } = numberPart(-12, 'nl-NL', { style: 'currency', currency: 'EUR' });
    expect(value).toContain(`${MINUS_SIGN}12`);
    expect(value).not.toContain('-');
  });
});
