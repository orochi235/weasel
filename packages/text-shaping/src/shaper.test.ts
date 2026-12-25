import { describe, it, expect, beforeAll, vi } from 'vitest';
import { Buffer, Feature, Font } from './vendor/harfbuzzjs/index';
import { loadShaper, type TextShaper } from './index';
import { ARABIC, DEVANAGARI, LATIN } from './__fixtures__/fonts';

let shaper: TextShaper;
beforeAll(async () => {
  shaper = await loadShaper();
});

const gids = (glyphs: readonly { gid: number }[]): number[] => glyphs.map((g) => g.gid);

describe('loadShaper — Arabic', () => {
  it('joins: a letter takes a different form beside another than alone', () => {
    const alone = shaper.shape(ARABIC, 'ب');
    const pair = shaper.shape(ARABIC, 'بب');
    // This face draws beh as a dotless body and a dot mark, so a beh is two glyphs.
    expect(alone).toHaveLength(2);
    expect(pair).toHaveLength(4);
    const body = (gs: readonly { gid: number; advance: number }[]) => gs.filter((g) => g.advance > 0).map((g) => g.gid);
    const [isolated] = body(alone);
    const [initial, final] = body(pair);
    expect(new Set([isolated, initial, final]).size).toBe(3);
  });

  it('comes back in logical order, with every glyph marked right to left', () => {
    const glyphs = shaper.shape(ARABIC, 'بب');
    expect(glyphs.map((g) => g.cluster)).toEqual([0, 0, 1, 1]);
    expect(glyphs.every((g) => g.rtl)).toBe(true);
  });

  it('gives a mark its own cluster and an offset onto its base', () => {
    const glyphs = shaper.shape(ARABIC, 'بَب');
    const fatha = glyphs.filter((g) => g.cluster === 1);
    expect(fatha).toHaveLength(1);
    expect(fatha[0].advance).toBe(0);
    // GPOS moves it onto the beh; HarfBuzz's y is up, and this one's is down.
    expect(fatha[0].dx).toBeCloseTo(-35 / 1000, 9);
    expect(fatha[0].dy).toBeCloseTo(54 / 1000, 9);
  });

  it('forms the lam-alef ligature', () => {
    const glyphs = shaper.shape(ARABIC, 'لا');
    expect(gids(glyphs)).not.toEqual(gids([...shaper.shape(ARABIC, 'ل'), ...shaper.shape(ARABIC, 'ا')]));
  });
});

describe('loadShaper — Devanagari', () => {
  it('forms the conjunct क्ष as one glyph of one cluster', () => {
    const glyphs = shaper.shape(DEVANAGARI, 'क्ष');
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].cluster).toBe(0);
    expect(glyphs[0].rtl).toBe(false);
  });

  it('draws the i-matra before the consonant it follows', () => {
    const ka = shaper.shape(DEVANAGARI, 'क')[0].gid;
    const glyphs = shaper.shape(DEVANAGARI, 'कि');
    expect(glyphs).toHaveLength(2);
    expect(glyphs[1].gid).toBe(ka);
    expect(glyphs[0].gid).not.toBe(ka);
  });
});

describe('loadShaper — features, outlines and mixed scripts', () => {
  it('turns on a feature it is asked for', () => {
    expect(shaper.hasFeature(LATIN, 'smcp')).toBe(true);
    expect(shaper.hasFeature(ARABIC, 'smcp')).toBe(false);
    const plain = shaper.shape(LATIN, 'b');
    const small = shaper.shape(LATIN, 'b', ['smcp']);
    expect(small[0].gid).not.toBe(plain[0].gid);
  });

  it('applies feature ranges at absolute text offsets across script boundaries', () => {
    const [small] = shaper.shape(LATIN, 'b', ['smcp']);
    const [plain] = shaper.shape(LATIN, 'b');
    const text = '𐐀 b';
    expect(shaper.shape(LATIN, text, ['smcp[3:4]']).at(-1)).toMatchObject({ gid: small.gid, cluster: 3 });
    expect(shaper.shape(LATIN, text, ['smcp[0:1]']).at(-1)).toMatchObject({ gid: plain.gid, cluster: 3 });
  });

  it('draws a glyph in em space, y down, moved by the offset asked for', () => {
    const [a] = shaper.shape(LATIN, 'A');
    const d = shaper.glyphD(LATIN, a.gid)!;
    const moved = shaper.glyphD(LATIN, a.gid, 1, 0)!;
    const ys = [...d.matchAll(/-?\d+(\.\d+)?/g)].map((m) => Number(m[0])).filter((_, i) => i % 2 === 1);
    // A capital stands above its baseline, so its y values are negative.
    expect(Math.min(...ys)).toBeLessThan(-0.5);
    expect(Math.max(...ys)).toBeLessThanOrEqual(0.001);
    expect(moved).not.toBe(d);
    expect(shaper.glyphD(LATIN, shaper.shape(LATIN, ' ')[0].gid)).toBeNull();
  });

  it('shapes each script of mixed text in its own direction', () => {
    const glyphs = shaper.shape(ARABIC, 'بب ب');
    expect(glyphs.every((g) => g.rtl)).toBe(true);
    const mixed = shaper.shape(LATIN, 'Ab');
    expect(mixed.every((g) => !g.rtl)).toBe(true);
  });

  it('selects a language\'s own forms: Sindhi meem differs from the default', () => {
    const plain = shaper.shape(ARABIC, 'م');
    const sindhi = shaper.shape(ARABIC, 'م', [], 'sd');
    expect(sindhi[0].gid).not.toBe(plain[0].gid);
    // A language whose forms the face does not distinguish draws the default.
    expect(gids(shaper.shape(ARABIC, 'م', [], 'ar'))).toEqual(gids(plain));
    expect(shaper.shape(ARABIC, 'م', [], '')).toBe(plain);
  });

  it('shapes a piece a closing bracket opens in its opener\'s script, though it holds no letter of it', () => {
    const set = vi.spyOn(Buffer.prototype, 'setScript');
    try {
      // `) 123` holds no Arabic letter; the face's Urdu or Sindhi digits need HarfBuzz told it is Arabic.
      shaper.shape(ARABIC, 'متن (ABC) 123', [], 'ur');
      expect(set.mock.calls.map(([s]) => s)).toEqual(['Arab', 'Latn', 'Arab']);
    } finally {
      set.mockRestore();
    }
  });

  it('hands back the same array for the same request', () => {
    expect(shaper.shape(LATIN, 'Abc')).toBe(shaper.shape(LATIN, 'Abc'));
  });
});

describe('loadShaper — context', () => {
  it('gives a letter the form that joins it to the text around it, and draws none of that text', () => {
    const pair = shaper.shape(ARABIC, 'بب');
    const first = shaper.shape(ARABIC, 'ب', [], undefined, { after: 'ب' });
    const second = shaper.shape(ARABIC, 'ب', [], undefined, { before: 'ب' });
    expect(first).toEqual(pair.filter((g) => g.cluster === 0));
    expect(second).toEqual(pair.filter((g) => g.cluster === 1).map((g) => ({ ...g, cluster: 0 })));
    // Asked for alone, the same letter is still its isolated form.
    expect(gids(shaper.shape(ARABIC, 'ب'))).not.toEqual(gids(first));
    expect(shaper.shape(ARABIC, 'ب', [], undefined, { before: '', after: '' })).toBe(shaper.shape(ARABIC, 'ب'));
  });

  it('keeps apart requests whose context and text run together', () => {
    const asks = [['ب', 'بب', ''], ['بب', 'ب', ''], ['', 'بب', 'ب'], ['', 'ببب', '']] as const;
    const shape = (bytes: ArrayBuffer, [before, text, after]: (typeof asks)[number]) =>
      shaper.shape(bytes, text, [], undefined, { before, after }).map((g) => ({ ...g }));
    const warmed = ARABIC.slice(0);
    for (const ask of asks) expect(shape(warmed, ask)).toEqual(shape(ARABIC.slice(0), ask));
  });

  it('counts a feature range from the start of the text, and reads only the nearest context', () => {
    const [small] = shaper.shape(LATIN, 'b', ['smcp']);
    const [plain] = shaper.shape(LATIN, 'b');
    const shape = (range: string) => shaper.shape(LATIN, 'ab', [range], undefined, { before: 'abc'.repeat(1000) + '\u{1F600}' });
    expect(shape('smcp[1:2]')[1]).toMatchObject({ gid: small.gid, cluster: 1 });
    expect(shape('smcp[0:1]')[1]).toMatchObject({ gid: plain.gid, cluster: 1 });
    expect(shape('smcp[1:]')[1]).toMatchObject({ gid: small.gid, cluster: 1 });
  });
});

describe('loadShaper — refusals', () => {
  it('does not ask HarfBuzz to draw a glyph ID absent from the face', () => {
    const draw = vi.spyOn(Font.prototype, 'glyphToJson');
    try {
      expect(shaper.glyphD(LATIN, 1000)).toBeNull();
      expect(draw).not.toHaveBeenCalled();
    } finally {
      draw.mockRestore();
    }
  });

  it('refuses a non-finite glyph offset', () => {
    const [a] = shaper.shape(LATIN, 'A');
    for (const [dx, dy] of [[Infinity, 0], [0, -Infinity], [NaN, 0], [0, NaN]]) {
      expect(() => shaper.glyphD(LATIN, a.gid, dx, dy)).toThrow(/weasel glyphD: the offset .* is not finite/);
    }
  });

  it('refuses a feature setting holding a character outside ASCII with its own error', () => {
    for (const tag of ['smcp\u200B', '“liga”']) {
      expect(() => shaper.shape(LATIN, 'abc', [tag])).toThrow(/weasel shape: ".*" is not an OpenType feature setting/);
    }
  });

  it('refuses a language tag holding a character outside ASCII with its own error', () => {
    expect(() => shaper.shape(LATIN, 'abc', [], 'sr\u2011Latn')).toThrow(/weasel shape: ".*" is not a BCP 47 language tag/);
  });

  it('refuses a language tag HarfBuzz would read only a prefix of', () => {
    // `sd,en` would select the Sindhi meem from the prefix `sd`.
    for (const tag of ['sd,en', 'en_US', 'sr-', '-sr', 'sr--Latn', 'sr Latn', 'toolongtag', 'sr\u0000']) {
      expect(() => shaper.shape(ARABIC, 'م', [], tag)).toThrow(/weasel shape: ".*" is not a BCP 47 language tag/);
    }
    for (const tag of ['sr-Latn', 'x-bogus', 'en-x-doc00001', 'zh-Hant-TW']) expect(() => shaper.shape(LATIN, 'abc', [], tag)).not.toThrow();
  });

  it('keeps a bounded number of parsed feature settings', () => {
    const parse = vi.spyOn(Feature, 'fromString');
    try {
      shaper.shape(LATIN, 'abc', ['kern[0:1]']);
      for (let k = 1; k <= 1000; k++) shaper.shape(LATIN, 'abc', [`kern[0:${k + 1}]`]);
      parse.mockClear();
      shaper.shape(LATIN, 'abd', ['kern[0:1]']);
      expect(parse).toHaveBeenCalledTimes(1);
    } finally {
      parse.mockRestore();
    }
  });
});
