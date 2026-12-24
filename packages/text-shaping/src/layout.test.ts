import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { loadFontOutlines, registerFontOutlines } from '@weasel-js/font';
import { bidi } from '@weasel-js/bidi';
import {
  layoutRuns, paintRuns, registerShaper, resolveRuns, resolveTextStyle, textLineBounds, textLineBoxes, DEFAULT_TEXT_FILL,
  type LayoutRunsOptions,
} from '@weasel-js/text';
import { loadShaper, type TextShaper } from './index';
import { ARABIC, DEVANAGARI, LATIN } from './__fixtures__/fonts';

/** Text laid out end to end through weasel's layout with HarfBuzz registered. */

let shaper: TextShaper;
let unregister: () => void;
beforeAll(async () => {
  shaper = await loadShaper();
  unregister = registerShaper(shaper);
  for (const [family, bytes] of [['shape-ar', ARABIC], ['shape-deva', DEVANAGARI], ['shape-latn', LATIN]] as const) {
    registerFontOutlines(family, { weight: 400, style: 'normal' }, bytes);
    await loadFontOutlines(family);
  }
});
afterAll(() => unregister());

const OPTS: LayoutRunsOptions = { maxWidth: Infinity, lineHeight: 1.2, align: 'left', bidi };

function lay(text: string, family: string, opts: Partial<LayoutRunsOptions> = {}, caps = false, lang?: string) {
  const runs = resolveRuns(
    [{ text, ...(caps ? { fontVariantCaps: 'small-caps' as const } : {}) }],
    resolveTextStyle({ fontFamily: family, fontSize: 100, lang }, { fill: DEFAULT_TEXT_FILL }),
  );
  const laid = layoutRuns(runs, { ...OPTS, ...opts });
  return { runs, laid, painted: paintRuns(laid, runs) };
}

/** Glyph indices each drawn cluster holds, left to right. */
const drawnGids = (painted: ReturnType<typeof paintRuns>): number[][] =>
  painted.groups.flatMap((g) => g.glyphs)
    .sort((a, b) => a.x - b.x)
    .map((g) => g.key.split('#')[1].split(';').map((part) => Number(part.split('@')[0])));

describe('layout shaped by HarfBuzz', () => {
  it('stays within the bounds found without a layout, which leave a joined script to one', () => {
    const texts = ['AB Cab cba', 'a\nBCA cab', 'abc '.repeat(30)];
    for (const text of texts) for (const wrap of [false, true]) {
      const pose = { x: 5, y: 7, width: 300, height: 100, text, style: { fontFamily: 'shape-latn', fontSize: 40, wrap } };
      const b = textLineBounds(pose)!;
      for (const l of textLineBoxes(pose)) {
        expect(l.x).toBeGreaterThanOrEqual(b.x);
        expect(l.y).toBeGreaterThanOrEqual(b.y);
        expect(l.x + l.width).toBeLessThanOrEqual(b.x + b.width);
        expect(l.y + l.height).toBeLessThanOrEqual(b.y + b.height + 1e-9);
      }
    }
    expect(textLineBounds({ x: 0, y: 0, width: 9, height: 9, text: 'بب', style: { fontFamily: 'shape-ar' } })).toBeNull();
  });

  it('joins Arabic: each beh of بب draws a different form from a beh alone', () => {
    const alone = drawnGids(lay('ب', 'shape-ar').painted);
    const pair = drawnGids(lay('بب', 'shape-ar').painted);
    expect(pair).toHaveLength(2);
    // Each beh is a dotless body and its dot. Isolated, initial and final
    // bodies are three different glyphs.
    const forms = new Set([...alone, ...pair].map((gids) => gids.join(',')));
    expect(forms.size).toBe(3);
  });

  /** `texts`, one run each, in as many colors. */
  function colored(...texts: string[]) {
    const style = resolveTextStyle({ fontFamily: 'shape-ar', fontSize: 100 }, { fill: DEFAULT_TEXT_FILL });
    const runs = texts.flatMap((text, i) => resolveRuns([{ text }], style)
      .map((r) => ({ ...r, fill: { paint: { kind: 'solid' as const, color: `#00000${i}` } } })));
    return paintRuns(layoutRuns(runs, OPTS), runs);
  }
  const drawn = (painted: ReturnType<typeof paintRuns>) =>
    painted.groups.flatMap((g) => g.glyphs).sort((a, b) => a.x - b.x).map((g) => [g.key, Math.round(g.x * 1e6) / 1e6]);

  it('joins two letters in two colors as in one, each in its own paint', () => {
    const two = colored('ب', 'ب');
    expect(drawn(two)).toEqual(drawn(colored('بب')));
    expect(two.groups.map((g) => [g.glyphs.length, g.fill?.paint])).toEqual([
      [1, { kind: 'solid', color: '#000001' }], [1, { kind: 'solid', color: '#000000' }],
    ]);
  });

  it('joins across a mark at the boundary, and not across a zero-width non-joiner', () => {
    expect(drawn(colored('بَ', 'ب'))).toEqual(drawn(colored('بَب')));
    // The mark's own glyph starts a run here; the letters on both sides of it still join.
    const bodies = drawnGids(colored('ب', 'َب')).filter((gids) => gids.length > 1);
    expect(bodies).toEqual(drawnGids(colored('بب')));
    expect(drawn(colored('ب', '\u200cب'))).toEqual(drawn(colored('ب\u200cب')));
    expect(drawn(colored('ب\u200c', 'ب'))).toEqual(drawn(colored('ب\u200cب')));
  });

  it('draws a lam and an alef in two colors as two joined letters rather than their ligature', () => {
    const lam = shaper.shape(ARABIC, 'ل', [], undefined, { after: 'ا' }).map((g) => g.gid);
    const alef = shaper.shape(ARABIC, 'ا', [], undefined, { before: 'ل' }).map((g) => g.gid);
    expect(drawnGids(colored('ل', 'ا'))).toEqual([alef, lam]);
    expect(lam).not.toEqual(shaper.shape(ARABIC, 'ل').map((g) => g.gid));
    expect(alef).not.toEqual(shaper.shape(ARABIC, 'ا').map((g) => g.gid));
  });

  it('sets Arabic right to left: the first letter is drawn on the right', () => {
    const { laid, painted } = lay('بب', 'shape-ar');
    const [first, second] = laid.lines[0].cells;
    expect(first.x).toBeGreaterThan(second.x);
    const glyphs = painted.groups.flatMap((g) => g.glyphs).sort((a, b) => a.x - b.x);
    // The initial form opens the word, on the right; the final form closes it.
    const initial = shaper.shape(ARABIC, 'بب')[0].gid;
    expect(glyphs[1].key).toContain(`#${initial}`);
  });

  it('forms the Devanagari conjunct क्ष as one glyph drawn from its first code point', () => {
    const { laid, painted } = lay('क्ष', 'shape-deva');
    const cells = laid.lines[0].cells;
    expect(cells).toHaveLength(3);
    expect(cells[0].advance).toBeGreaterThan(0);
    expect(cells[1].advance).toBe(0);
    expect(cells[2].advance).toBe(0);
    expect(drawnGids(painted)).toEqual([[shaper.shape(DEVANAGARI, 'क्ष')[0].gid]]);
    // Code point by code point, the same text draws a ka, a virama and a ssa.
    unregister();
    try {
      expect(lay('क्ष', 'shape-deva').painted.groups.flatMap((g) => g.glyphs)).toHaveLength(3);
    } finally {
      unregister = registerShaper(shaper);
    }
  });

  it('draws small caps from the face\'s own small capitals', () => {
    const { runs, painted } = lay('Ab', 'shape-latn', {}, true);
    expect(runs[0].fontFeatures).toEqual(['smcp']);
    const smallB = shaper.shape(LATIN, 'b', ['smcp'])[0].gid;
    expect(drawnGids(painted)[1]).toEqual([smallB]);
  });

  it('draws the forms of the node\'s language: a Sindhi meem', () => {
    const plain = drawnGids(lay('م', 'shape-ar').painted);
    const sindhi = drawnGids(lay('م', 'shape-ar', {}, false, 'sd').painted);
    expect(sindhi).toEqual([[shaper.shape(ARABIC, 'م', [], 'sd')[0].gid]]);
    expect(sindhi).not.toEqual(plain);
  });
});
