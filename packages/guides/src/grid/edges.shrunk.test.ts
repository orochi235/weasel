import { describe, expect, it } from 'vitest';
import { roundToCell } from './roundToCell';

describe('grid readers at the edges, shrunk from the property tests', () => {
  it('leaves a value as it was rather than round it on a cell that is no length', () => {
    // A zero cell sent every value to 0.
    expect(roundToCell(5, 0)).toBe(5);
    expect(roundToCell(5, -2)).toBe(5);
    expect(roundToCell(-0, 0)).toBe(0);
  });
});
