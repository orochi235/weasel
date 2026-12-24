import { fraction, integer } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { isExactHere } from '../QuantityDemo';

describe('QuantityDemo exact-here probe', () => {
  it('calls a value the integer kind rounded inexact', () => {
    expect(isExactHere(integer(), 1_200_000.001)).toBe(false);
    expect(isExactHere(integer(), 1_200_000)).toBe(true);
  });

  it('calls the fraction presets exact', () => {
    expect(isExactHere(fraction({ mixed: true }), 1 / 12)).toBe(true);
    expect(isExactHere(fraction({ of: 'π' }), (3 * Math.PI) / 4)).toBe(true);
  });
});
