import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import {
  _resetDynamicFontsForTests, _resetFallbackForTests, _resetFontRegistryForTests, __setGlyphRasterizerForTests,
} from '@weasel-js/font/test-seams';
import { cachedLayoutRuns, registerShaper, type ShapedGlyph, type TextShaper } from '@weasel-js/text';
import type { TextDrawCommand } from '@weasel-js/renderer';
import { startEdit } from './textEdit';
import { caretAt, caretX, typingCommands } from './valueRows';
import { textLine } from './textWidth';
import { THEME_METRICS as m, outlineFace } from './menu.fixture';

/**
 * A typed row's caret, selection, and click targets against the text the row draws, laid out by the renderer: in a
 * face the text falls back from, with an emoji drawn as one color glyph, and through a shaper that joins `fi`.
 */

const W = 300;
const ROW = { y: 0, height: m.rowHeight };
const entry = { kind: 'text' as const, key: 't', label: 'T', value: '', set: () => {} };

/** The row's draw commands with `draft` typed and `[anchor, caret)` selected, in `family`. */
function drawn(draft: string, family: string, anchor: number, caret: number) {
  const ink = { fg: '#fff', muted: '#888', border: '#444', font: { fontFamily: family, fontSize: m.font.size } };
  const lineOf = (t: string) => textLine(t, m.font.size, family);
  const edit = { ...startEdit(entry, draft), anchor, caret };
  const cmds = typingCommands({ x: 0, y: 0, width: W, height: 100 }, ROW, edit, m, ink, '#00f', lineOf);
  const text = cmds.find((c): c is TextDrawCommand => c.kind === 'text')!;
  // The text as the renderer lays it out: each code point's left edge, and the line's right end.
  const laid = cachedLayoutRuns(text.runs, { maxWidth: Infinity, alignWidth: text.width, lineHeight: 1.2, align: 'right' }, 'read');
  const line = laid.lines[0]!;
  const edges = [...line.cells.map((c) => text.x + c.x), text.x + line.x1];
  const sel = cmds.find((c) => c.kind === 'path' && c.path.kind === 'rect') as { path: { x: number; width: number } } | undefined;
  return { edges, sel: sel?.path, caretX: (at: number) => caretX({ ...edit, anchor: at, caret: at }, W, m, lineOf), lineOf };
}

/** Each cluster stop of `draft` is where the renderer drew it, as a caret, a selection's end, and a click. */
function expectLinedUp(draft: string, family: string, stops: readonly number[]): void {
  for (const at of stops) {
    const { edges, caretX: x, lineOf } = drawn(draft, family, 0, at);
    expect(x(at) - 1).toBeCloseTo(edges[at]!, 6);
    expect(caretAt(draft, W, m, edges[at]! + 0.2, lineOf)?.at).toBe(at);
    if (at === 0) continue;
    const { sel } = drawn(draft, family, 0, at);
    expect(sel!.x).toBeCloseTo(edges[0]!, 6);
    expect(sel!.x + sel!.width).toBeCloseTo(edges[at]!, 6);
  }
}

const realFetch = global.fetch;
const realBitmap = global.createImageBitmap;
beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetDynamicFontsForTests();
  _resetFallbackForTests();
  global.fetch = vi.fn(async (url: string) => (url.endsWith('.json')
    ? { ok: true, json: async () => FIXTURE_FONT }
    : { ok: true, blob: async () => new Blob(['PNG'], { type: 'image/png' }) })) as never;
  global.createImageBitmap = vi.fn(async () => ({ width: 512, height: 512, close() {} })) as never;
  // A code point the face lacks is a 30-wide canvas glyph, and an emoji cluster a 48-wide color one, baked at 48 px.
  __setGlyphRasterizerForTests({
    faceMetrics: () => ({ ascent: 40, descent: 8 }),
    rasterize: () => ({ width: 20, height: 24, alpha: new Uint8ClampedArray(20 * 24).fill(255), left: 0, top: 20, advance: 30 }),
    rasterizeColor: () => ({ width: 60, height: 60, rgba: new Uint8ClampedArray(60 * 60 * 4).fill(255), left: 0, top: 50, advance: 48 }),
  });
  await registerFont('Fixture Face', {}, '/fixture.json', '/fixture.png');
});
afterEach(() => {
  _resetDynamicFontsForTests();
  _resetFontRegistryForTests();
  global.fetch = realFetch;
  global.createImageBitmap = realBitmap;
});

describe('a typed row lines up with the text it draws', () => {
  it('in a script the face falls back from', () => {
    // A and B are the face's own, kerned as a pair; あ and い are drawn from the fallback.
    expectLinedUp('ABあBい', 'Fixture Face', [0, 1, 2, 3, 4, 5]);
  });

  it('around an emoji drawn as one color glyph', () => {
    // A, the family's five code points, B: a caret stops either side of the family, never inside it.
    expectLinedUp('A👨‍👩‍👧B', 'Fixture Face', [0, 1, 6, 7]);
  });

  describe('through a shaper', () => {
    let unregister: (() => void) | null = null;
    afterEach(() => { unregister?.(); unregister = null; });

    /** Every letter is a 0.5 em glyph, except `fi`, which is one 0.6 em ligature. */
    const ligatures: TextShaper = {
      shape: (_face, text) => {
        const out: ShapedGlyph[] = [];
        for (let i = 0; i < text.length; i++) {
          const fi = text.startsWith('fi', i);
          out.push({ gid: fi ? 7 : text.charCodeAt(i), cluster: i, advance: fi ? 0.6 : 0.5, dx: 0, dy: 0, rtl: false });
          if (fi) i++;
        }
        return out;
      },
      glyphD: (_face, gid) => `M0 0L${gid} 0Z`,
      hasFeature: () => false,
    };

    it('across a ligature, which a caret splits as the renderer does', async () => {
      await outlineFace('Shaped', 0.5);
      unregister = registerShaper(ligatures);
      expectLinedUp('office', 'Shaped', [0, 1, 2, 3, 4, 5, 6]);
      // The ligature is narrower than the f and i it joins: measuring `f` on its own would put the caret 0.2 em right.
      const { edges } = drawn('office', 'Shaped', 0, 0);
      expect(edges[4]! - edges[2]!).toBeCloseTo(0.6 * m.font.size, 6);
    });
  });
});
