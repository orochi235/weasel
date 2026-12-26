import { describe, expect, it } from 'vitest';
import { createLodState, readingLodState, viewKeyOf } from './lodState';

describe('viewKeyOf', () => {
  it('answers the view’s own record for a reading of it, however deep, and for a view within it', () => {
    const state = createLodState();
    expect(viewKeyOf(state)).toBe(state);
    const reading = readingLodState(state);
    expect(viewKeyOf(reading)).toBe(state);
    expect(viewKeyOf(readingLodState(reading))).toBe(state);
    expect(viewKeyOf(reading.within!('inset'))).toBe(state.within!('inset'));
  });
});
