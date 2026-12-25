import { describe, expect, it } from 'vitest';
import { amountGrid } from './amountGrid';
import { NUMBER_FORMAT } from './tokenTypes';

describe('amountGrid', () => {
  const grid = amountGrid([0.0001, 0.0005])!;
  const field = new Intl.NumberFormat('en-US', NUMBER_FORMAT);

  it('rounds a tie as a number field shows it', () => {
    expect(grid.finest).toBe(0.0001);
    expect(grid.round(0.00015)).toBe(0.0002);
    expect(String(grid.round(0.00015))).toBe(field.format(0.00015));
  });

  it('rounds a tie the slider reaches through its log track as the field does', () => {
    expect(grid.round(2 ** Math.log2(0.00015))).toBe(0.0002);
    expect(grid.round(2 ** Math.log2(0.00025))).toBe(0.0003);
  });
});
