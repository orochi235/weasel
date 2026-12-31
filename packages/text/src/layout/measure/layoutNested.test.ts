/** An engine may lay text out from inside a callback: the layout it was called from comes out as
 *  it would from an engine that does not, and an engine that throws leaves the next one whole. */
import { beforeEach, describe, expect, it } from 'vitest';
import { glyphOutline, registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { bidi } from '@weasel-js/bidi';
import type { BidiEngine } from '../bidi/bidiSeam';
import { layoutRuns, type LaidOutRuns } from './layoutRuns';
import type { LayoutRunsOptions } from './layoutOpts';
import type { TextShaper } from '../shaping/shaperSeam';
import { registerFixture, RUN_PLAIN, stubFetch } from '../testing/fontFixtures';

const FACE = 'shaped';
const shaped = (text: string) => ({ ...RUN_PLAIN(text), fontFamily: FACE });

beforeEach(async () => {
  _resetFontRegistryForTests();
  stubFetch();
  await registerFixture('inter', [{}]);
  registerFontOutlines(FACE, { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 0L1 0Z',
      embedding: () => ({ sfnt: new ArrayBuffer(8) } as unknown as FaceEmbedding),
    }),
  });
  glyphOutline(FACE, 400, 'normal', 65);
  await new Promise((r) => setTimeout(r, 0));
});

/** Each letter its own glyph, as wide as its code point says. */
const SHAPER: TextShaper = {
  shape: (_face, text) => [...text].map((ch, cluster) =>
    ({ gid: ch.codePointAt(0)!, cluster, advance: 0.3 + (ch.codePointAt(0)! % 5) / 10, dx: 0, dy: 0, rtl: false })),
  glyphD: (_face, gid) => `M0 0L${gid} 0Z`,
  hasFeature: () => false,
};

/** Longer than the outer text, in more runs, lines, and clusters. */
const nest = (): LaidOutRuns => layoutRuns(
  [RUN_PLAIN('BA AB\tBAB e'), RUN_PLAIN('\u0301 AB\u00adBA\n\nB A B A'), shaped('BABA BABA BABA')],
  { maxWidth: 40, lineHeight: 3, align: 'right', direction: 'rtl', bidi, shaper: SHAPER, tabSize: 3 },
);

/** `engine` with every method calling `first` before it answers. */
function calling<E extends object>(engine: E, first: () => void): E {
  return Object.fromEntries(Object.entries(engine).map(([name, method]) =>
    [name, (...args: unknown[]) => { first(); return (method as (...a: unknown[]) => unknown)(...args); }])) as E;
}

const RUNS = [shaped('AB e'), shaped('\u0301BA AB\tA'), RUN_PLAIN('AB BA\nאב AB BA')];
const lay = (engine: BidiEngine, shaper: TextShaper): LaidOutRuns => {
  const opts: LayoutRunsOptions = { maxWidth: 100, lineHeight: 1.2, align: 'justify', bidi: engine, shaper };
  return layoutRuns(RUNS, opts);
};

/** Everything a layout says, its views built. */
const read = (laid: LaidOutRuns) => ({
  bounds: { ...laid.bounds },
  lines: laid.lines.map((l) => ({
    box: [l.x0, l.y0, l.x1, l.y1, l.baselineY, l.srcEnd, l.justified],
    cells: l.cells.map((c) => ({ ...c })),
    glyphs: l.glyphs.map((g) => [g.run, g.cp, g.x, g.advance, g.shaped?.key ?? null]),
  })),
});

describe('a layout started inside another', () => {
  it('leaves the outer one as an engine that starts none does', () => {
    const plain = read(lay(bidi, SHAPER));
    const alone = read(nest());
    expect(plain.lines.length).toBeGreaterThan(2);
    const seen: LaidOutRuns[] = [];
    const nested = () => { seen.push(nest()); };
    expect(read(lay(bidi, calling(SHAPER, nested)))).toEqual(plain);
    expect(read(lay(calling(bidi, nested), SHAPER))).toEqual(plain);
    expect(seen.length).toBeGreaterThan(4);
    for (const laid of seen) expect(read(laid)).toEqual(alone);
  });

  it('comes out whole after an engine that throws', () => {
    const plain = read(lay(bidi, SHAPER));
    const fail = () => { throw new Error('engine'); };
    for (const method of ['shape', 'glyphD'] as const) {
      expect(() => lay(bidi, { ...SHAPER, [method]: fail })).toThrow('engine');
      expect(read(lay(bidi, SHAPER))).toEqual(plain);
    }
    for (const method of ['analyze', 'reorder', 'paragraphLevel', 'mirror'] as const) {
      expect(() => lay({ ...bidi, [method]: fail }, SHAPER)).toThrow('engine');
      expect(read(lay(bidi, SHAPER))).toEqual(plain);
    }
  });

  it('gives the shared scratch back, so a layout after one that threw nests as the first did', () => {
    const plain = read(lay(bidi, SHAPER));
    expect(() => lay({ ...bidi, reorder: () => { throw new Error('engine'); } }, SHAPER)).toThrow('engine');
    expect(read(lay(calling(bidi, nest), SHAPER))).toEqual(plain);
  });
});
