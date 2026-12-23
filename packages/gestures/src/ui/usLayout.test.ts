import { describe, it, expect } from 'vitest';
import { usKeycapOf, usKeyNameOf, usLayoutCharsOf } from './usLayout';

describe('usLayoutCharsOf', () => {
  it('gives a punctuation or digit key\'s characters, unshifted then shifted', () => {
    expect(usLayoutCharsOf('BracketRight')).toEqual([']', '}']);
    expect(usLayoutCharsOf('Digit8')).toEqual(['8', '*']);
    expect(usLayoutCharsOf('KeyA')).toBeUndefined();
  });
});

describe('usKeycapOf', () => {
  it('reads two spellings of one keycap alike', () => {
    expect(usKeycapOf('[')).toBe(usKeycapOf('{'));
    expect(usKeycapOf('a')).toBe(usKeycapOf('A'));
  });

  it('tells distinct keys apart', () => {
    expect(usKeycapOf('Delete')).not.toBe(usKeycapOf('Backspace'));
    expect(usKeycapOf('[')).not.toBe(usKeycapOf(']'));
  });
});

describe('usKeyNameOf', () => {
  it('names the key a code sends', () => {
    const codes = ['KeyA', 'Digit1', 'BracketRight', 'ShiftLeft', 'Numpad1', 'NumpadAdd', 'Space', 'ArrowUp', 'F13'];
    expect(codes.map(usKeyNameOf)).toEqual(['a', '1', ']', 'Shift', '1', '+', ' ', 'ArrowUp', 'F13']);
  });
});
