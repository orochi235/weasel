/** A layout begun while another is under way, as a shaper that measures other text as it shapes begins one. */
import { beforeEach, expect, it } from 'vitest';
import { registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { resolveRuns } from '../../runs/resolveRuns';
import { resolveTextStyle } from '../../textStyle';
import { cachedLayoutRuns, evictRuns, evictRunsForRefill, LAYOUT_CACHE_STRUCTURAL_LIMIT, _resetLayoutCacheForTests } from './layoutCache';
import type { LayoutRunsOptions } from '../measure/layoutOpts';
import type { TextShaper } from '../shaping/shaperSeam';

const runsOf = (text: string) => resolveRuns([{ text }], resolveTextStyle({ fontFamily: 'nest', fontSize: 20 }));

/** One options object for every call, as the renderer passes. */
const opts: LayoutRunsOptions = { maxWidth: 0, lineHeight: 1.2, align: 'left' };
let nested: (() => void) | undefined;
opts.shaper = {
  shape: (_face, text) => {
    const run = nested;
    nested = undefined;
    run?.();
    return [...text].map((c, i) => ({ gid: c.codePointAt(0)!, cluster: i, advance: 0.5, dx: 0, dy: 0, rtl: false }));
  },
  glyphD: () => null,
  hasFeature: () => false,
} satisfies TextShaper;
const lay = (runs: ReturnType<typeof runsOf>, maxWidth: number, use: 'read' | 'keep' = 'read') => {
  opts.maxWidth = maxWidth;
  return cachedLayoutRuns(runs, opts, use);
};

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  registerFontOutlines('nest', { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null,
      embedding: () => ({ sfnt: new ArrayBuffer(8) } as unknown as FaceEmbedding),
    }),
  });
  lay(runsOf('warm'), 100);
  await new Promise((r) => setTimeout(r, 0));
  _resetLayoutCacheForTests();
});

it.each([0, LAYOUT_CACHE_STRUCTURAL_LIMIT])('files each layout under its own options, with %i texts held before', (held) => {
  for (let i = 0; i < held; i++) lay(runsOf(`held ${i}`), 100);
  const outer = runsOf('some words that wrap'), inner = runsOf('reference text');
  let shaped = false;
  nested = () => { shaped = true; lay(inner, 500); };
  const wrapped = lay(outer, 100, 'keep').lines.length;
  expect(shaped).toBe(true);
  expect(wrapped).toBeGreaterThan(1);
  // By identity, then by content.
  for (const runs of [outer, runsOf('some words that wrap')]) {
    expect(lay(runs, 500).lines).toHaveLength(1);
    expect(lay(runs, 100).lines).toHaveLength(wrapped);
  }
  expect(lay(runsOf('reference text'), 500).bounds.width).toBeCloseTo(140, 6);
});

it.each([evictRunsForRefill, evictRuns])('does not cache a layout invalidated during shaping', (evict) => {
  const runs = runsOf('old');
  nested = () => {
    evict(runs);
    runs[0].text = 'replacement';
    lay(runsOf('other'), 500);
  };
  lay(runs, 500);
  expect(lay(runs, 500).bounds.width).toBeCloseTo(110);
});
