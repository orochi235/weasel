/**
 * Grapheme clusters: the unit CSS `letter-spacing` tracks, and therefore the
 * unit every tracked width in this package counts. `measuredWidth` and
 * `layoutRuns` both read clusters from here, so the 2D path, the GL path and
 * a DOM overlay agree on how many gaps a string has.
 */

import { isDefaultIgnorable } from '@weasel-js/font';

let segmenter: Intl.Segmenter | null | undefined;

const NEEDS_SEGMENTING = /[\r\u0300-\uffff]/;

function graphemeSegmenter(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      : null;
  }
  return segmenter;
}

/**
 * UTF-16 offsets just past each grapheme cluster of `text`, ascending — the
 * last is `text.length`. Without `Intl.Segmenter` every code point is its own
 * cluster. With `into`, that array is emptied, refilled and returned.
 */
export function graphemeEnds(text: string, into?: number[]): number[] {
  const out = into ?? [];
  // Written by index and cut to length once: `length = 0` drops the backing
  // store, so pushing after it reallocated `into` every call.
  let n = 0;
  // Nothing below U+0300 extends a cluster except the LF of a CRLF, so text
  // made only of those is one cluster per code unit without asking.
  if (!NEEDS_SEGMENTING.test(text)) {
    for (let i = 1; i <= text.length; i++) out[n++] = i;
  } else {
    const seg = graphemeSegmenter();
    if (seg) {
      n = segmentedEnds(seg, text, out);
    } else {
      let at = 0;
      for (const ch of text) out[n++] = at += ch.length;
    }
  }
  out.length = n;
  return out;
}

/** A code unit no cluster rule reaches across: below U+0300, and not a CR. */
const plain = (u: number): boolean => u < 0x300 && u !== 13;

/**
 * {@link graphemeEnds} through `seg`, written into `out`, returning the count.
 * `seg` allocates for every cluster it hands out, so it is asked only about
 * the clusters of stretches that need it: between two plain units there is
 * always a boundary. A stretch runs from the plain unit before its first other
 * unit to the plain unit after its last, since a prepended mark joins the one
 * after it and an emoji sequence can open on © or ®.
 */
function segmentedEnds(seg: Intl.Segmenter, text: string, out: number[]): number {
  const len = text.length;
  let segments: Intl.Segments | null = null;
  let n = 0;
  let i = 0;
  while (i < len) {
    if (plain(text.charCodeAt(i)) && (i + 1 === len || plain(text.charCodeAt(i + 1)))) {
      out[n++] = ++i;
      continue;
    }
    let end = i + 1;
    for (;;) {
      while (end < len && !plain(text.charCodeAt(end))) end++;
      if (end === len) break;
      end++;
      if (end === len || plain(text.charCodeAt(end))) break;
    }
    segments ??= seg.segment(text);
    while (i < end) {
      const s = segments.containing(i)!;
      out[n++] = i = s.index + s.segment.length;
    }
  }
  return n;
}

/**
 * Whether the cluster `text.slice(start, end)` is tracked: every one but a
 * cluster made only of default-ignorable code points (a soft hyphen, a
 * zero-width space, a word joiner, a BOM), which draws nothing, so CSS
 * `letter-spacing` leaves it out. A soft hyphen tracks once a line wraps at it
 * and it draws a hyphen in its place, but that hyphen is counted where it is
 * drawn. A visible cluster ending in one, `A` and a ZWJ, is tracked.
 */
export function trackedEnd(text: string, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    const cp = text.codePointAt(i)!;
    if (cp < 0xad || !isDefaultIgnorable(cp)) return true;
    if (cp > 0xffff) i++;
  }
  return false;
}

/** How many times `text` is tracked: its grapheme clusters, less those that draw nothing. */
export function trackedClusterCount(text: string): number {
  let n = 0;
  let start = 0;
  for (const end of graphemeEnds(text)) {
    if (trackedEnd(text, start, end)) n++;
    start = end;
  }
  return n;
}
