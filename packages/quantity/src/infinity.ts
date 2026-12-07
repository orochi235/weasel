import type { Part } from './kind';
import { MINUS_SIGN, withoutBidiMarks } from './number';
import type { Display } from './quantity';

interface Word {
  text: string;
  spoken: string;
}

const POSITIVE: Word = { text: '∞', spoken: 'infinity' };
const NEGATIVE: Word = { text: `${MINUS_SIGN}∞`, spoken: 'minus infinity' };
const SPELLINGS = ['∞', 'inf', 'infinity', 'infinite'];

function word(w: string | { text: string; spoken?: string }): Word {
  return typeof w === 'string' ? { text: w, spoken: w } : { text: w.text, spoken: w.spoken ?? w.text };
}

/** The word `display` uses for `+Infinity` (`sign` 1) or `−Infinity` (`sign` −1). */
export function infinityWord(display: Display | undefined, sign: 1 | -1): Word {
  const w = display?.infinity;
  if (w === undefined) return sign > 0 ? POSITIVE : NEGATIVE;
  if (sign > 0) return word(w);
  return typeof w === 'object' && w.negative !== undefined ? word(w.negative) : NEGATIVE;
}

/** ±Infinity as its one `infinity` part. No unit or symbol rides along: a word
 *  like `never` stands alone, which is how a control knows to drop a suffix. */
export function infinityParts(value: number, display: Display | undefined): Part[] {
  return [{ type: 'infinity', value: infinityWord(display, value > 0 ? 1 : -1).text }];
}

/** ±Infinity when `typed` is one of the display's words for it. The closest match wins whatever its sign: as
 *  written, then folded by `locale`, then folded as English; and within each, the shown text before the spoken. */
function wordMatch(typed: string, display: Display | undefined, locale: string): number | undefined {
  const folds = [(s: string) => s, (s: string) => s.toLocaleLowerCase(locale), (s: string) => s.toLowerCase()];
  const signs = [[Infinity, infinityWord(display, 1)], [-Infinity, infinityWord(display, -1)]] as const;
  for (const fold of folds) {
    const want = fold(typed);
    for (const field of ['text', 'spoken'] as const) {
      for (const [value, w] of signs) if (fold(w[field].trim()) === want) return value;
    }
  }
  return undefined;
}

/** Typed text as ±Infinity when it names it — the display's own words, `∞`,
 *  `inf`, `infinity` or `infinite`, signed or not — else `undefined`. */
export function readInfinity(text: string, display: Display | undefined, locale: string): number | undefined {
  const trimmed = text.trim();
  const word = wordMatch(trimmed, display, locale);
  if (word !== undefined) return word;
  // The built-in spellings are English, so `INF` in `tr-TR` lowers to `inf` and not to `ınf`.
  const m = /^([+\-−]?)\s*(.*)$/s.exec(withoutBidiMarks(trimmed).toLowerCase())!;
  if (!SPELLINGS.includes(m[2]!)) return undefined;
  return m[1] === '-' || m[1] === MINUS_SIGN ? -Infinity : Infinity;
}
