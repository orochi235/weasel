import { describe, it, expect } from 'vitest';
import { toHex8, hexAlpha, withAlpha01, mergeAlphaFromPrev } from './hexAlpha';

describe('toHex8', () => {
  it('expands #rgb to #rrggbbff', () => {
    expect(toHex8('#abc')).toBe('#aabbccff');
  });
  it('expands #rrggbb to #rrggbbff', () => {
    expect(toHex8('#aabbcc')).toBe('#aabbccff');
  });
  it('returns #rrggbbaa unchanged (lowercased)', () => {
    expect(toHex8('#aabbccdd')).toBe('#aabbccdd');
  });
  it('passes through non-hex', () => {
    expect(toHex8('rgb(1,2,3)')).toBe('rgb(1,2,3)');
  });
  it('passes through a malformed # value instead of expanding it', () => {
    expect(toHex8('#xyz')).toBe('#xyz');
    expect(toHex8('#12345')).toBe('#12345');
    expect(withAlpha01('#xyz', 0.5)).toBe('#xyz');
    expect(withAlpha01('#abcdefzz', 0.5)).toBe('#abcdefzz');
    expect(hexAlpha('#aabbcc8g')).toBe(1);
  });
  it('expands #rgba to #rrggbbaa', () => {
    expect(toHex8('#F008')).toBe('#ff000088');
    expect(hexAlpha(toHex8('#f008'))).toBeCloseTo(0x88 / 255);
    expect(withAlpha01('#f008', 1)).toBe('#ff0000ff');
  });
});

describe('hexAlpha', () => {
  it('reads alpha from hex8', () => {
    expect(hexAlpha('#aabbcc80')).toBeCloseTo(0x80 / 255);
  });
  it('reads alpha from #rgba', () => {
    expect(hexAlpha('#f008')).toBeCloseTo(0x88 / 255);
    expect(mergeAlphaFromPrev('#00ff00', '#f008')).toBe('#00ff0088');
  });
  it('returns 1 for hex without alpha', () => {
    expect(hexAlpha('#aabbcc')).toBe(1);
  });
  it('returns 1 for non-hex', () => {
    expect(hexAlpha('red')).toBe(1);
  });
});

describe('withAlpha01', () => {
  it('replaces alpha', () => {
    expect(withAlpha01('#aabbccff', 0.5)).toBe('#aabbcc80');
  });
  it('clamps below 0', () => {
    expect(withAlpha01('#aabbccff', -1)).toBe('#aabbcc00');
  });
  it('clamps above 1', () => {
    expect(withAlpha01('#aabbcc00', 2)).toBe('#aabbccff');
  });
  it('passes through non-hex', () => {
    expect(withAlpha01('red', 0.5)).toBe('red');
  });
});

describe('mergeAlphaFromPrev', () => {
  it('keeps explicit alpha from picked when length is 9 (lowercased)', () => {
    expect(mergeAlphaFromPrev('#aabbcc80', '#000000ff')).toBe('#aabbcc80');
  });
  it('lowercases an already-8-char picked color', () => {
    expect(mergeAlphaFromPrev('#AABBCC80', '#000000ff')).toBe('#aabbcc80');
  });
  it('keeps the alpha a picked #rgba names', () => {
    expect(mergeAlphaFromPrev('#abc8', '#000000ff')).toBe('#aabbcc88');
  });
  it('reads a color copied with whitespace around it as every other helper does', () => {
    expect(mergeAlphaFromPrev('#00ff00', '#f008 ')).toBe('#00ff0088');
    expect(mergeAlphaFromPrev(' #aabbcc80', '#000')).toBe('#aabbcc80');
    expect(toHex8(' #f008 ')).toBe('#ff000088');
    expect(withAlpha01('\t#f00', 0)).toBe('#ff000000');
  });
  it('borrows alpha from prev when picked is 7-char', () => {
    expect(mergeAlphaFromPrev('#aabbcc', '#11223380')).toBe('#aabbcc80');
  });
});
