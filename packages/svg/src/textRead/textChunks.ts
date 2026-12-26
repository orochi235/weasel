/**
 * SVG's text chunks: a run of glyphs from one an absolute `x` places to the
 * next, which `text-anchor` places alone, over its own advance.
 */
import { resolveAlign, type TextStyle } from '@weasel-js/text';

/** How far each glyph of `line` carries the pen toward the next, `pens` being
 *  its pens: the last one to the line's far end. */
export function advancesOf(line: { readonly x0: number; readonly x1: number }, pens: readonly number[], rtl: boolean): number[] {
  return pens.map((p, j) => (j < pens.length - 1 ? Math.abs(pens[j + 1]! - p) : rtl ? p - line.x0 : line.x1 - p));
}

/** What share of a text chunk's advance lies before its anchor: 0 at its left
 *  edge, ½ at its middle, 1 at its right, as `text-anchor` resolves. */
export function anchorShare(style: TextStyle, rtl: boolean): number {
  const edge = resolveAlign(style.align ?? 'left', rtl ? 'rtl' : 'ltr');
  return edge === 'center' ? 0.5 : edge === 'right' ? 1 : 0;
}

/** Whether `share` anchors a chunk at its start, where it already sits. */
export const anchorsAtStart = (share: number, rtl: boolean): boolean => share === (rtl ? 1 : 0);

/**
 * The pens `at` with each text chunk moved where `text-anchor` puts it. A chunk
 * runs from a glyph `chunkAt` marks, which an absolute `x` places, to the next;
 * SVG anchors each one alone, at the pen its first glyph's `x` and `dx` give it,
 * over its advance: the measured `adv` of its glyphs and the `dx` inside it,
 * which `at` already carries. A chunk `held` marks stays where it is.
 */
export function anchorChunks(
  at: readonly number[], chunkAt: (i: number) => boolean, adv: readonly number[], share: number, rtl: boolean,
  held: (i: number) => boolean = () => false,
): number[] {
  const out = [...at];
  if (anchorsAtStart(share, rtl)) return out;
  for (let s = 0; s < at.length;) {
    let e = s + 1;
    while (e < at.length && !chunkAt(e)) e++;
    if (!held(s)) {
      const p0 = at[s]!;
      const last = e - 1;
      const end = rtl ? at[last]! - adv[last]! : at[last]! + adv[last]!;
      const shift = rtl ? (1 - share) * (p0 - end) : -share * (end - p0);
      for (let i = s; i < e; i++) out[i] = at[i]! + shift;
    }
    s = e;
  }
  return out;
}

/** How far to move a line's start so that, once the text's own anchor is
 *  taken over the line's `width`, its first glyph lands at the pen anchoring
 *  its first chunk gave it: none where that anchor is the chunk's start. */
export const lineCompensation = (width: number, share: number, rtl: boolean): number => (rtl ? -(1 - share) : share) * width;

/** The extent of glyphs `from` to `to` (inclusive) of a line whose pens are `at`. */
export const extentOf = (at: readonly number[], adv: readonly number[], from: number, to: number, rtl: boolean): number =>
  rtl ? at[from]! - (at[to]! - adv[to]!) : at[to]! + adv[to]! - at[from]!;

/** The last of `pieces` whose `<tspan>` places more than one glyph with an `x` list of its own, or -1 for none. */
export function lastListed(pieces: readonly { readonly tspan: Element | null; readonly run: { readonly text: string } }[]): number {
  let last = -1;
  pieces.forEach(({ tspan, run }, k) => {
    if (tspan && run.text !== '' && (tspan.getAttribute('x')?.trim().split(/[\s,]+/).length ?? 0) > 1) last = k;
  });
  return last;
}
