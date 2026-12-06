/** Where text breaks into grapheme clusters and words, by the platform's `Intl.Segmenter` where it has one. */

let segmenter: Intl.Segmenter | null | undefined;

/** Code-point offsets into `draft` that start a grapheme cluster, its end included: where a caret can stand.
 *  Every offset, where the platform has no `Intl.Segmenter`. */
export function clusterStops(draft: string): number[] {
  segmenter ??= typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const n = Array.from(draft).length;
  if (!segmenter) return Array.from({ length: n + 1 }, (_, i) => i);
  const stops = [0];
  let at = 0;
  for (const { segment } of segmenter.segment(draft)) stops.push((at += Array.from(segment).length));
  return stops;
}

let words: Intl.Segmenter | null | undefined;

/** The words of `chars` as code-point spans `[start, end)`, by the platform's word segmenter, which splits Chinese,
 *  Japanese, and Thai written without spaces into words; null where the platform has none. */
export function wordSpans(chars: readonly string[]): Array<[number, number]> | null {
  words ??= typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;
  if (!words) return null;
  const out: Array<[number, number]> = [];
  let at = 0;
  for (const { segment, isWordLike } of words.segment(chars.join(''))) {
    const end = at + Array.from(segment).length;
    if (isWordLike) out.push([at, end]);
    at = end;
  }
  return out;
}
