/**
 * The real MINUS SIGN (U+2212), which display formatting uses instead of the
 * ASCII HYPHEN-MINUS (U+002D) that `toLocaleString` and template literals
 * produce. It is the same visual width as `+`, so columns of signed numbers
 * align.
 */
export const MINUS_SIGN = '−';

/** `-` swapped for {@link MINUS_SIGN} at the front of already-formatted text,
 *  past the bidi marks some locales write before a sign (`؜-` in `ar-EG`). */
export function signed(text: string): string {
  return text.replace(LEADING_HYPHEN, `$1${MINUS_SIGN}`);
}

const LEADING_HYPHEN = /^([\u061c\u200e\u200f]*)-/;
