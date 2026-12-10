import { describe, expect, it } from 'vitest';
import type { ShapedGlyph } from '@weasel-js/text-shaping';
import { visualOrder, type ShapedString } from '../shapedVisualOrder';

const g = (gid: number, cluster: number, rtl: boolean): ShapedGlyph => ({ gid, cluster, advance: 1, dx: 0, dy: 0, rtl });
const gids = (glyphs: readonly ShapedGlyph[]) => glyphs.map((x) => x.gid);
/** `text` shaped one glyph per character, numbered from `first`. */
const each = (text: string, first: number, rtl: boolean): ShapedString =>
  ({ text, glyphs: [...text].map((_, i) => g(first + i, i, rtl)) });

describe('visualOrder', () => {
  it('reverses right-to-left clusters but keeps the glyphs inside one in drawn order', () => {
    // Cluster 0 shapes to glyphs 1 then 2; cluster 1 to glyph 3.
    expect(gids(visualOrder([{ text: 'אב', glyphs: [g(1, 0, true), g(2, 0, true), g(3, 1, true)] }]))).toEqual([3, 1, 2]);
  });

  it('keeps a left-to-right run inside a right-to-left line in its own order', () => {
    const glyphs = [g(1, 0, true), g(2, 2, true), g(3, 4, false), g(4, 5, false)];
    expect(gids(visualOrder([{ text: 'אבגדab', glyphs }]))).toEqual([3, 4, 2, 1]);
  });

  it('keeps European digits left to right inside a right-to-left run', () => {
    expect(gids(visualOrder([each('12 בא', 1, true)]))).toEqual([5, 4, 3, 1, 2]);
  });

  it('reverses separately shaped right-to-left strings as a whole line', () => {
    expect(gids(visualOrder([each('א', 1, true), each('ב', 2, true), each('ג', 3, true)]))).toEqual([3, 2, 1]);
  });

  it('leaves a left-to-right line as it came', () => {
    expect(gids(visualOrder([each('ab', 1, false), each('c', 3, false)]))).toEqual([1, 2, 3]);
  });

  it('keeps separately shaped left-to-right strings in order inside a right-to-left line', () => {
    expect(gids(visualOrder([each('א', 1, true), each('a', 2, false), each('b', 3, false)]))).toEqual([2, 3, 1]);
  });

  it('reverses separately shaped right-to-left strings as one run inside a left-to-right line', () => {
    expect(gids(visualOrder([each('a', 1, false), each('אב', 2, true), each('גד', 4, true)]))).toEqual([1, 5, 4, 3, 2]);
  });
});
