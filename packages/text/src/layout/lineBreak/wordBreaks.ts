/**
 * UAX #14's one tailoring this package makes: Thai, Lao, Khmer, and Burmese write no spaces between words, and the
 * default rules give them no opportunity inside a run of letters. Browsers break them at the word boundaries their
 * segmenter finds, so the canvas does too, by `Intl.Segmenter` for each run's language. `lineBreakOpportunities`
 * stays untailored, as its conformance test reads it.
 */
import { BREAK_ALLOWED, lineBreakOpportunities, NO_BREAK } from './lineBreaks';

const WORD_LETTER = /\p{L}/u;
const WORD_END = /[\p{L}\p{M}]/u;

/** The language of the run code point `k` sits in, or `undefined` for none. */
export type LangAt = (k: number) => string | undefined;

/** Whether `cp` is in a script written without spaces between words that a dictionary segments. */
function unspaced(cp: number): boolean {
  return (cp >= 0x0e00 && cp <= 0x0eff) // Thai, Lao
    || (cp >= 0x1000 && cp <= 0x109f) // Myanmar
    || (cp >= 0x1780 && cp <= 0x17ff) || (cp >= 0x19e0 && cp <= 0x19ff) // Khmer
    || (cp >= 0xa9e0 && cp <= 0xa9ff) || (cp >= 0xaa60 && cp <= 0xaa7f); // Myanmar extensions
}

/** Least recently used first. A tag is the document's to write, so the count is bounded. */
const segmenters = new Map<string, Intl.Segmenter>();
const SEGMENTER_LIMIT = 32;

function wordSegmenter(lang: string | undefined): Intl.Segmenter | null {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return null;
  const key = lang ?? '';
  let seg = segmenters.get(key);
  if (seg !== undefined) {
    segmenters.delete(key);
  } else {
    try {
      seg = new Intl.Segmenter(lang, { granularity: 'word' });
    } catch {
      seg = new Intl.Segmenter(undefined, { granularity: 'word' });
    }
    if (segmenters.size >= SEGMENTER_LIMIT) segmenters.delete(segmenters.keys().next().value!);
  }
  segmenters.set(key, seg);
  return seg;
}

/**
 * Allow a break in `out`, opportunities over `cps` as `lineBreakOpportunities` gives them, at each word boundary
 * inside a stretch of an unspaced script, segmented in the language `langAt` gives its first code point. A stretch
 * is cut where the language changes. Returns `out`.
 */
export function tailorWordBreaks(cps: ArrayLike<number>, out: Uint8Array, langAt: LangAt | null = null): Uint8Array {
  const n = cps.length;
  let k = 0;
  while (k < n) {
    if (!unspaced(cps[k])) { k++; continue; }
    const start = k;
    const lang = langAt?.(start);
    while (k < n && unspaced(cps[k]) && (langAt === null || langAt(k) === lang)) k++;
    if (k - start < 2) continue;
    const seg = wordSegmenter(lang);
    if (seg === null) return out;
    // Every code point of these scripts is one UTF-16 unit, so a segment's index is a code point's.
    let text = '';
    for (let i = start; i < k; i++) text += String.fromCharCode(cps[i]);
    for (const { index } of seg.segment(text)) {
      if (index > 0 && out[start + index] === NO_BREAK && WORD_END.test(text[index - 1]) && WORD_LETTER.test(text[index])) {
        out[start + index] = BREAK_ALLOWED;
      }
    }
  }
  return out;
}

/** {@link lineBreakOpportunities}, tailored by {@link tailorWordBreaks}: where a wrap may end a line. */
export function wrapOpportunities(cps: ArrayLike<number>, langAt: LangAt | null = null): Uint8Array {
  return tailorWordBreaks(cps, lineBreakOpportunities(cps), langAt);
}
