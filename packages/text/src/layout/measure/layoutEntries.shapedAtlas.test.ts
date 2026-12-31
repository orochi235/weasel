/** Shaping on an atlas face where the shaper keeps every code point's own glyph and changes only how
 *  far the pen moves: the atlas still draws the glyph, and the shaper's advance spaces it. */
import { beforeEach, describe, expect, it } from 'vitest';
import { registerFontOutlines, glyphOutline, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontRegistryForTests, _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import type { ShapedGlyph, TextShaper } from '../shaping/shaperSeam';
import { layoutAndPaint } from '../testing/layoutAndPaint';
import { registerFixture, RUN_PLAIN, stubFetch } from '../testing/fontFixtures';

const OPTS = { maxWidth: Infinity, lineHeight: 1.2, align: 'left' } as const;

/** Each code point its own glyph, `advances[i]` ems wide; a null is one the face has no glyph for. */
const shaperOf = (advances: Record<string, (number | null)[]>): TextShaper => ({
  shape: (_face, text) => [...text].map((ch, i): ShapedGlyph => {
    const advance = advances[text][i];
    return { gid: advance === null ? 0 : ch.codePointAt(0)!, cluster: i, advance: advance ?? 0.9, dx: 0, dy: 0, rtl: false };
  }),
  glyphD: (_face, gid) => `M0 0L${gid} 0Z`,
  hasFeature: () => false,
});

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  stubFetch();
  // Drawn at the atlas's own size: A advances 23 and B 22, with -1 between A and B.
  await registerFixture('inter', [{}]);
  registerFontOutlines('inter', { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 0L1 0Z',
      embedding: () => ({ sfnt: new ArrayBuffer(8), glyphIndexOf: (cp: number) => cp } as unknown as FaceEmbedding),
    }),
  });
  glyphOutline('inter', 400, 'normal', 65);
  await new Promise((r) => setTimeout(r, 0));
});

describe('an atlas glyph the shaping kept', () => {
  it('moves the pen by the shaper\'s advance, with no pair kerning on top, and draws from the atlas', () => {
    const out = layoutAndPaint([RUN_PLAIN('AB')], { ...OPTS, shaper: shaperOf({ AB: [0.75, 0.5] }) });
    expect(out.lines[0].cells.map((c) => [c.x, c.advance])).toEqual([[0, 24], [24, 16]]);
    expect(out.bounds.width).toBe(40);
    expect(out.lines[0].glyphs.map((g) => g.shaped)).toEqual([null, null]);
    expect(out.groups.map((g) => [g.source, g.quads.length])).toEqual([['atlas', 2]]);
  });

  it('keeps the kerning a space\'s advance holds', () => {
    const out = layoutAndPaint([RUN_PLAIN('A B')], { ...OPTS, shaper: shaperOf({ 'A B': [0.75, 0.125, 0.5] }) });
    expect(out.lines[0].cells.map((c) => c.x)).toEqual([0, 24, 28]);
  });

  it('kerns by the pair table across a run boundary', () => {
    const out = layoutAndPaint([RUN_PLAIN('A'), RUN_PLAIN('B')], { ...OPTS, shaper: shaperOf({ A: [0.75], B: [0.5] }) });
    expect(out.lines[0].cells.map((c) => c.x)).toEqual([0, 23]);
    expect(out.bounds.width).toBe(39);
  });

  it('kerns by the pair table beside a code point the shaping left out', () => {
    const out = layoutAndPaint([RUN_PLAIN('AB')], { ...OPTS, shaper: shaperOf({ AB: [0.75, null] }) });
    expect(out.lines[0].cells.map((c) => [c.x, c.advance])).toEqual([[0, 23], [23, 22]]);
  });
});
