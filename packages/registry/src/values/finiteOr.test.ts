import { expect, it } from 'vitest';
import { finiteOr } from './finiteOr';

it('answers the value when it is a finite number, zero included, and the fallback otherwise', () => {
  expect(finiteOr(0, 5)).toBe(0);
  expect(finiteOr(-2.5, 5)).toBe(-2.5);
  for (const v of [NaN, Infinity, -Infinity, '1', null, undefined]) expect(finiteOr(v, 5), String(v)).toBe(5);
  expect(finiteOr('x', null)).toBeNull();
});
