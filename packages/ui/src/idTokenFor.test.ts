import { expect, it } from 'vitest';
import { idTokenFor } from './idTokenFor';

it('keeps distinct row keys distinct in ID references', () => {
  const keys = ['A\u2000B', 'A 00B', 'A%2000B', 'A\uD800B'];
  const tokens = keys.map(idTokenFor);
  expect(new Set(tokens).size).toBe(keys.length);
  expect(tokens.every((token) => !/\s/.test(token))).toBe(true);
});
