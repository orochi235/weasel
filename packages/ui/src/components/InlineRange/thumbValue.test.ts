import { describe, expect, it } from 'vitest';
import { stepOf, thumbValue } from './thumbValue';

describe('stepOf', () => {
  it('reads a step as the native range does', () => {
    expect(stepOf(undefined)).toBe(1);
    expect(stepOf(5)).toBe(5);
    expect(stepOf('any')).toBeUndefined();
    expect(stepOf('Any')).toBeUndefined();
    expect(stepOf(' 2.5')).toBe(2.5);
    expect(stepOf('.5')).toBe(0.5);
    expect(stepOf('1e1')).toBe(10);
    expect(stepOf('10px')).toBe(10);
    expect(stepOf('1.e5')).toBe(1);
  });

  it('takes 1 for a step that does not parse as a positive number', () => {
    for (const bad of ['0xA', '0b11', 'abc', '', '-2', '0', 'Infinity', Infinity, -1, ' any']) expect(stepOf(bad)).toBe(1);
  });
});

describe('thumbValue', () => {
  it('snaps to the grid of the step the native range reads, not JavaScript number syntax', () => {
    expect(thumbValue(17, 0, 100, '0xA')).toBe(17);
  });
});
