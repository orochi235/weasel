import { describe, expect, it } from 'vitest';
import { cssString, cssUnescape } from '../index';

describe('cssString', () => {
  it('quotes text so its quotes, backslashes and line breaks read back as written', () => {
    const text = 'Designer\'s "Dark" \\ copy\n\r\f';
    const written = cssString(text);
    expect(written).toBe('"Designer\'s \\"Dark\\" \\\\ copy\\a \\d \\c "');
    expect(cssUnescape(written.slice(1, -1))).toBe(text);
  });

  it('writes U+0000 as the U+FFFD that CSS reads it as', () => {
    expect(cssString('a\0b')).toBe('"a\ufffdb"');
  });
});

describe('cssUnescape', () => {
  it('replaces a code point out of range with U+FFFD', () => {
    expect(cssUnescape('\\0 \\d800 \\110000')).toBe('\ufffd\ufffd\ufffd');
  });
});

it('decodes CSS hex terminators and string continuations', () => {
  expect(cssUnescape('\\41\u00a0B')).toBe('A\u00a0B');
  expect(cssUnescape('\\41\r\nB')).toBe('AB');
  for (const newline of ['\n', '\r', '\r\n', '\f']) expect(cssUnescape('A\\' + newline + 'B')).toBe('AB');
});
