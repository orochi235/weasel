import { registeredBidi, warnRtlWithoutEngine } from './layout/bidi/bidiRegistry';
import type { BidiEngine } from './layout/bidi/bidiSeam';
import { analyzeParagraphs, orderLine } from './layout/bidi/bidiLines';

const BIDI_CONTROL = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const BIDI_CONTROLS = /^[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+$/;

/**
 * `graphemes`, one paragraph in logical order, as a run reading `direction` lays them: in display order left to right
 * under `'ltr'`, right to left under `'rtl'`. A grapheme in a right-to-left stretch takes its mirrored glyph, `(` for
 * `)`. Graphemes holding only bidi controls drop out. Reordering takes the engine `registerBidi` was given; with none,
 * the graphemes show in logical order left to right, as a line of left-to-right text shows them.
 */
export function visualGraphemes(
  graphemes: readonly string[],
  direction: 'ltr' | 'rtl',
  bidi: BidiEngine | null = registeredBidi(),
): string[] {
  const codePoints: number[] = [];
  const owner: number[] = [];
  // Each grapheme's own first character that is not a bidi control, which places and mirrors it: a mark it carries
  // reads at a level of its own.
  const anchor: number[] = [];
  graphemes.forEach((g, i) => {
    anchor.push(-1);
    for (const ch of g) {
      if (anchor[i] === -1 && !BIDI_CONTROL.test(ch)) anchor[i] = codePoints.length;
      codePoints.push(ch.codePointAt(0)!);
      owner.push(i);
    }
  });
  if (codePoints.length === 0) return [];
  if (bidi === null) {
    warnRtlWithoutEngine(codePoints, 'weasel visualGraphemes');
    const logical = graphemes.filter((g) => !BIDI_CONTROLS.test(g));
    return direction === 'rtl' ? logical.reverse() : logical;
  }
  // As layout orders a line: an engine's stray position dropped, and a character it removed (a zero-width space)
  // put back beside the one before it.
  const { visual, levels } = orderLine(analyzeParagraphs(bidi, codePoints, () => false, direction), 0, codePoints.length);
  const out: string[] = [];
  for (const k of visual) {
    const i = owner[k]!;
    if (anchor[i] !== k) continue;
    out.push(levels[k]! % 2 === 1 ? mirrored(bidi, graphemes[i]!, codePoints[k]!) : graphemes[i]!);
  }
  return direction === 'rtl' ? out.reverse() : out;
}

/** `g` with `cp`, its first character that is not a bidi control, mirrored. */
function mirrored(bidi: BidiEngine, g: string, cp: number): string {
  const m = bidi.mirror(cp);
  if (m === null) return g;
  const ch = String.fromCodePoint(cp);
  const at = g.indexOf(ch);
  return g.slice(0, at) + String.fromCodePoint(m) + g.slice(at + ch.length);
}
