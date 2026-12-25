/**
 * `fontFamilies` over CSS family lists spelled every way CSS allows: names quoted or written as identifiers, with
 * hex and character escapes, comments, and any CSS whitespace between tokens, and names holding escaped spaces,
 * no-break and other non-CSS spaces, quotes, commas and backslashes. It reads back the names the list denotes, and
 * `serializeFontFamilies` writes a list that reads back the same.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { fontFamilies, serializeFontFamilies } from './cssFamily';
import { runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 400;
const CSS_SPACE = [' ', '\t', '\n', '\r', '\f'];

const char = fc.oneof(
  { weight: 6, arbitrary: fc.constantFrom('a', 'B', 'z', '0', 'f', '-', '_') },
  { weight: 3, arbitrary: fc.constantFrom(' ', '  ', '\u00a0', '\u2003', '\u3000', '\t') },
  { weight: 2, arbitrary: fc.constantFrom('"', "'", '\\', ',', '/', '*', '(', ')', '&', 'é', '😀') },
);
const name = fc.string({ unit: char, minLength: 1, maxLength: 8 });
/** Words joined by single spaces, which an identifier spelling may write as separate identifiers. */
const words = fc.array(fc.string({ unit: fc.constantFrom('a', 'B', 'z', 'é', '\u00a0'), minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 3 })
  .map((ws) => ws.join(' '));

const gap = fc.array(fc.oneof(fc.constantFrom(...CSS_SPACE), fc.constantFrom('/* c */', '/**/', '/* , "x" */')), { maxLength: 3 })
  .map((parts) => parts.join(''));
const sep = fc.array(fc.oneof(fc.constantFrom(...CSS_SPACE), fc.constant('/* c */')), { minLength: 1, maxLength: 2 })
  .map((parts) => parts.join(''))
  .map((s) => (s.replace(/\/\*.*?\*\//g, '').length > 0 ? s : ` ${s}`));

/** `c` escaped as CSS reads it back: by its code point and the whitespace `ws` that ends a hex escape, or by itself. */
function escapeChar(c: string, hex: string | null): string {
  return hex === null ? `\\${c}` : `\\${c.codePointAt(0)!.toString(16)}${hex}`;
}

/** `n` as one CSS identifier: every character that cannot stand in one escaped. */
function asIdentifier(n: string, hex: string | null): string {
  return [...n].map((c) => (/[\w\-\u0080-\u{10ffff}]/u.test(c) && !CSS_SPACE.includes(c) ? c : escapeChar(c, hex))).join('');
}
const hexEnd = fc.oneof(fc.constant(null), fc.constantFrom(' ', '\t', '\n', '\r\n'));

const spelled = fc.oneof(
  fc.tuple(name, fc.constantFrom('"', "'")).map(([n, q]) => ({
    n, css: `${q}${[...n].map((c) => (c === q || c === '\\' ? `\\${c}` : c === '\n' ? '\\a ' : c)).join('')}${q}`,
  })),
  fc.tuple(name, hexEnd).map(([n, hex]) => ({ n, css: asIdentifier(n, hex) })),
  fc.tuple(words, sep).map(([n, s]) => ({ n, css: n.split(' ').map((w) => asIdentifier(w, null)).join(s) })),
);

const list = fc.array(fc.tuple(gap, spelled, gap), { minLength: 1, maxLength: 4 }).map((entries) => ({
  names: entries.map(([, { n }]) => n),
  css: entries.map(([a, { css }, b]) => `${a}${css}${b}`).join(','),
}));

describe('fontFamilies, property', () => {
  it('reads back the names any CSS spelling of a list denotes, and a serialized list reads back the same', async () => {
    const t = tally();
    await fc.assert(fc.property(list, ({ names, css }) => {
      expect(fontFamilies(css)).toEqual(names);
      expect(fontFamilies(serializeFontFamilies(css))).toEqual(names);
      if (css.includes('/*')) t.count('comment');
      if (/\\[0-9a-f]+[ \t\n]/.test(css)) t.count('hex');
      if (names.some((n) => /[\u00a0\u2003\u3000]/.test(n))) t.count('unicode space');
      if (names.some((n) => / {2}/.test(n))) t.count('doubled space');
    }), runs(RUNS));
    t.atLeast('comment', 50);
    t.atLeast('hex', 50);
    t.atLeast('unicode space', 50);
    t.atLeast('doubled space', 10);
  }, timeoutFor(RUNS, 2));
});
