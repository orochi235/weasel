import { describe, expect, it } from 'vitest';
import { cutKeysFor, type CutKeyState } from './cutKeys';

const start: CutKeyState = { cuts: ['c', 'e', 'g'], keys: [0, 1, 2], next: 3 };

describe('cutKeysFor', () => {
  it('keeps each remaining cut its key when one before it is removed', () => {
    expect(cutKeysFor(start, ['c', 'g']).keys).toEqual([0, 2]);
  });

  it('carries a moved cut its slot key', () => {
    expect(cutKeysFor(start, ['c', 'f', 'g']).keys).toEqual([0, 1, 2]);
  });

  it('gives an added cut a fresh key', () => {
    expect(cutKeysFor(start, ['c', 'e', 'g', 'b'])).toMatchObject({ keys: [0, 1, 2, 3], next: 4 });
  });
});
