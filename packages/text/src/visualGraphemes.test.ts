import { expect, test, vi } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import type { BidiEngine } from './layout/bidi/bidiSeam';
import { visualGraphemes as withEngine } from './visualGraphemes';

const visualGraphemes = (g: readonly string[], d: 'ltr' | 'rtl') => withEngine(g, d, bidi);

const chars = (s: string) => [...s];

test('left-to-right text in a left-to-right run keeps its order', () => {
  expect(visualGraphemes(chars('abc'), 'ltr').join('')).toBe('abc');
});

test('a Hebrew word inside English is shown reversed, in place', () => {
  expect(visualGraphemes(chars('ab אבג cd'), 'ltr').join('')).toBe('ab גבא cd');
});

test('a right-to-left run lays display order from the right, so an English word inside Hebrew still reads forward', () => {
  // Display order of 'אבג ab' under rtl is 'ab גבא'; laid from the right that is the reverse.
  expect(visualGraphemes(chars('אבג ab'), 'rtl').join('')).toBe([...'ab גבא'].reverse().join(''));
});

test('brackets in a right-to-left stretch take their mirrored glyph', () => {
  // Logical '(' is the rightmost glyph and shows as ')', so the run, laid from the right, starts with it.
  expect(visualGraphemes(chars('(א)'), 'rtl')).toEqual([')', 'א', '(']);
  expect(visualGraphemes(chars('א(ב)'), 'ltr')).toEqual(['(', 'ב', ')', 'א']);
});

test('a grapheme of several code points stays whole and in its own order', () => {
  const g = ['é', 'א', 'ב'];
  expect(visualGraphemes(g, 'ltr')).toEqual(['é', 'ב', 'א']);
});

test('bidi controls alone drop out', () => {
  expect(visualGraphemes(['a', '‫', 'b', '‬'], 'ltr')).toEqual(['a', 'b']);
  // Marks and isolates, which the engine keeps in its order, drop out too.
  expect(visualGraphemes(['a', '\u200f', 'b', '\u2067', 'c', '\u2069', '\u061c'], 'ltr')).toEqual(['a', 'b', 'c']);
});

test('with no engine registered, graphemes keep their logical order and controls drop out', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(withEngine(chars('ab אבג'), 'ltr', null)).toEqual(chars('ab אבג'));
  expect(withEngine(['a', '\u202b', 'b', '\u202c'], 'ltr', null)).toEqual(['a', 'b']);
  expect(warn).toHaveBeenCalledOnce();
  expect(String(warn.mock.calls[0]![0])).toMatch(/^weasel visualGraphemes: /);
  warn.mockRestore();
});

test('with no engine registered, a right-to-left run still shows the graphemes in logical order left to right', () => {
  expect(withEngine(chars('abc'), 'rtl', null)).toEqual(['c', 'b', 'a']);
});

test('a zero-width space the engine sets aside keeps its place', () => {
  expect(visualGraphemes(['a', '\u200b', 'b'], 'ltr')).toEqual(['a', '\u200b', 'b']);
});

test('an engine\'s position past the text is dropped, and the grapheme it skipped keeps its place', () => {
  // An adapter answering in UTF-16 offsets for code points: 2 names no code point of two.
  const utf16: BidiEngine = { ...bidi, reorder: () => ({ order: [0, 2], levels: [0, 0] }) };
  expect(withEngine(['\u{1F600}', 'a'], 'ltr', utf16)).toEqual(['\u{1F600}', 'a']);
});

test('a grapheme carrying a direction mark stands, and mirrors, by its own character', () => {
  // The mark reads at level 1 and B at 2, so the mark comes first in display order; B still follows A.
  expect(visualGraphemes(['A', 'B\u200f'], 'rtl')).toEqual(['B\u200f', 'A']);
  // The parenthesis reads right to left at level 1 though the mark after it reads at 2.
  expect(visualGraphemes(['\u05d0', ')\u200e'], 'rtl')).toEqual(['\u05d0', '(\u200e']);
});
