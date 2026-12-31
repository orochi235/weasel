import { describe, expect, it } from 'vitest';
import { codePointFloor, isOneChar } from './codePoint';

describe('codePointFloor', () => {
  it('steps back off the middle of a surrogate pair and leaves any other offset', () => {
    expect(codePointFloor('ab😀cd', 3)).toBe(2);
    expect(codePointFloor('ab😀cd', 2)).toBe(2);
    expect(codePointFloor('ab😀cd', 4)).toBe(4);
    expect(codePointFloor('\uD83D', 1)).toBe(1);
    expect(codePointFloor('', 0)).toBe(0);
  });
});

describe('isOneChar', () => {
  it('counts one code point as one character, an astral one included', () => {
    expect(isOneChar('a')).toBe(true);
    expect(isOneChar('😀')).toBe(true);
    expect(isOneChar('')).toBe(false);
    expect(isOneChar('ab')).toBe(false);
    expect(isOneChar('Enter')).toBe(false);
  });

  it('reads a lone surrogate as no character', () => {
    expect(isOneChar('\uD83D')).toBe(false);
    expect(isOneChar('\uDE00')).toBe(false);
  });
});
