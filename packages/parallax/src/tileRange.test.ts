import { describe, it, expect } from 'vitest';
import { tileRange } from './tileRange';

describe('tileRange', () => {
  it('returns the copies whose cell overlaps the visible range', () => {
    expect(tileRange(0, 100, 100)).toEqual({ from: 0, to: 1 });
    expect(tileRange(250, 460, 100)).toEqual({ from: 2, to: 4 });
  });

  it('walks negative copies, so panning either way keeps producing them', () => {
    expect(tileRange(-350, -120, 100)).toEqual({ from: -4, to: -2 });
  });

  it('widens the range by the bleed on both sides', () => {
    expect(tileRange(0, 100, 100, 1)).toEqual({ from: -1, to: 1 });
    expect(tileRange(0, 100, 100, 0)).toEqual({ from: 0, to: 1 });
  });

  it('answers no copies when a negative bleed leaves a cell no content', () => {
    expect(tileRange(20, 80, 100, -60)).toEqual({ from: 0, to: -1 });
    expect(tileRange(0, 1000, 100, -60)).toEqual({ from: 0, to: -1 });
    expect(tileRange(0, 1000, 100, -50)).toEqual({ from: 0, to: -1 });
  });

  it('answers the copy whose shrunk content shows, though the range is narrower than the shrink', () => {
    expect(tileRange(45, 55, 100, -40)).toEqual({ from: 0, to: 0 });
  });

  it('collapses to a single copy on a non-positive or non-finite period', () => {
    expect(tileRange(0, 500, 0)).toEqual({ from: 0, to: 0 });
    expect(tileRange(0, 500, -10)).toEqual({ from: 0, to: 0 });
    expect(tileRange(0, 500, Infinity)).toEqual({ from: 0, to: 0 });
  });
});
