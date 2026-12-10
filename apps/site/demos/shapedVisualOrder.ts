import { analyze, reorder } from '@weasel-js/bidi';
import type { ShapedGlyph } from '@weasel-js/text-shaping';

/** A string, and the glyphs `shape` gave it. */
export interface ShapedString {
  text: string;
  glyphs: readonly ShapedGlyph[];
}

/**
 * The glyphs of separately shaped strings, given in logical order, in the order
 * a pen meets them left to right. The strings read as one paragraph under the
 * Unicode Bidirectional Algorithm, so its direction is its first strong
 * character's, and digits inside right-to-left text keep their left-to-right
 * order; a cluster's own glyphs stay in the order `shape` drew them.
 */
export function visualOrder(shaped: readonly ShapedString[]): ShapedGlyph[] {
  const codePoints: number[] = [];
  // For each code point of the paragraph, the glyphs of the cluster holding it.
  const owner: (readonly ShapedGlyph[])[] = [];
  for (const { text, glyphs } of shaped) {
    const clusters = new Map<number, ShapedGlyph[]>();
    for (const g of glyphs) (clusters.get(g.cluster) ?? clusters.set(g.cluster, []).get(g.cluster)!).push(g);
    let held: readonly ShapedGlyph[] = [];
    for (let i = 0; i < text.length;) {
      const cp = text.codePointAt(i)!;
      held = clusters.get(i) ?? held;
      codePoints.push(cp);
      owner.push(held);
      i += cp > 0xffff ? 2 : 1;
    }
  }
  const out: ShapedGlyph[] = [];
  const placed = new Set<readonly ShapedGlyph[]>();
  // A cluster goes where the first of its characters lands.
  for (const i of reorder(analyze(codePoints), 0, codePoints.length).order) {
    if (placed.has(owner[i])) continue;
    placed.add(owner[i]);
    out.push(...owner[i]);
  }
  return out;
}
