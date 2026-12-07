import { registeredBidi, warnRtlWithoutEngine } from './layout/bidiRegistry';
import type { BidiEngine } from './layout/bidiSeam';
import { analyzeParagraphs, orderLine } from './layout/bidiLines';

const BIDI_CONTROLS = /^[؜‎‏‪-‮⁦-⁩]+$/;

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
  graphemes.forEach((g, i) => {
    for (const ch of g) {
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
  const seen = new Set<number>();
  const out: string[] = [];
  for (const k of visual) {
    const i = owner[k]!;
    if (seen.has(i)) continue;
    seen.add(i);
    if (BIDI_CONTROLS.test(graphemes[i]!)) continue;
    out.push(levels[k]! % 2 === 1 ? mirrored(bidi, graphemes[i]!) : graphemes[i]!);
  }
  return direction === 'rtl' ? out.reverse() : out;
}

function mirrored(bidi: BidiEngine, g: string): string {
  const first = g.codePointAt(0)!;
  const m = bidi.mirror(first);
  return m === null ? g : String.fromCodePoint(m) + g.slice(String.fromCodePoint(first).length);
}
