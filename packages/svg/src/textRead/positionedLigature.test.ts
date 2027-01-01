import { expect, it } from 'vitest';
import { loadFontOutlines, registerCanvasFont, registerFontOutlines, type FaceEmbedding, type OutlineFace } from '@weasel-js/font';
import { __setGlyphRasterizerForTests, _resetDynamicFontsForTests, _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import { layoutRuns, registerShaper, resolveRuns, resolveTextStyle } from '@weasel-js/text';
import { measuredPens } from './measuredLine';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

it.each([
  '<text font-family="ligature" font-size="100" x="0 100">fi</text>',
  '<text font-family="ligature" font-size="100"><tspan x="0 100">fi</tspan></text>',
])('measures positioned glyphs with the shaping they retain in %s', async (body) => {
  const face: OutlineFace = {
    unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.7, kernOf: () => 0,
    glyphD: () => 'M0 0L1 0L1 1Z',
    embedding: () => ({ sfnt: new ArrayBuffer(8) } as FaceEmbedding),
  };
  registerFontOutlines('ligature', {}, new ArrayBuffer(4), { parser: () => face });
  await loadFontOutlines('ligature');
  const unregister = registerShaper({
    shape: (_face, text) => [{ gid: 7, cluster: 0, advance: text === 'fi' ? 1 : 0.7, dx: 0, dy: 0, rtl: false }],
    glyphD: () => 'M0 0L1 0L1 1Z',
    hasFeature: () => false,
  });
  try {
    expect(measuredPens([{ text: 'fi' }], 2, { fontFamily: 'ligature', fontSize: 100 }, false, () => false)).not.toBeTypeOf('string');
    const { nodes, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
    expect(warnings).toEqual([]);
    const node = nodes[0] as SvgTextNode;
    const style = resolveTextStyle(node.style);
    const { lines } = layoutRuns(resolveRuns(node.runs ?? [{ text: node.text }], style), {
      maxWidth: Infinity, lineHeight: style.lineHeight, align: 'left', direction: 'ltr',
    });
    expect(lines[0]!.cells.map(({ x }) => node.x + x)).toEqual([0, 100]);
  } finally {
    unregister();
    _resetFontOutlinesForTests();
  }
});

it('measures a color emoji from the ink of its closing code point', () => {
  _resetDynamicFontsForTests();
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 22 }),
    rasterizeColor: () => ({ width: 1, height: 1, rgba: new Uint8ClampedArray([255, 0, 0, 255]), left: 0, top: 1, advance: 48 }),
  });
  const release = registerCanvasFont('emoji-probe');
  try {
    const run = { text: '1\uFE0F\u20E3' };
    expect(measuredPens([run], 3, { fontFamily: 'emoji-probe' }, false, () => false)).not.toBeTypeOf('string');
  } finally {
    release();
    _resetDynamicFontsForTests();
  }
});
