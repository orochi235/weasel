import { describe, expect, it } from 'vitest';
import { createMarkdownRenderer } from './markdownRenderer';

/** 10px a character, with the pair `AV` kerned 5px closer. */
const kerned = (text: string): number => text.length * 10 - (text.includes('AV') ? 5 : 0);

interface Draw { text: string; x: number; direction: string }

/** A context with no `letterSpacing`, recording each fill and stroke and each transform's pen. */
function recordingCtx() {
  const draws: Draw[] = [];
  const pens: number[] = [];
  const ctx = {
    font: '', fillStyle: '#000', strokeStyle: '#000', textAlign: 'left', textBaseline: 'alphabetic', direction: 'ltr',
    measureText: (text: string) => ({ width: kerned(text) }),
    fillText(text: string, x: number) { draws.push({ text, x, direction: ctx.direction }); },
    strokeText(text: string, x: number) { draws.push({ text, x, direction: ctx.direction }); },
    fillRect() {},
    save() {}, restore() {},
    transform(_a: number, _b: number, _c: number, _d: number, e: number) { pens.push(e); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, raw: ctx, draws, pens };
}

describe('createMarkdownRenderer pen positions', () => {
  it('turns each glyph of a rotated run about the pen the layout measured, kerning included', () => {
    const { ctx, pens } = recordingCtx();
    const r = createMarkdownRenderer(ctx, [{ text: 'AV', rotate: 90 }, { text: 'B', bold: true }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(pens).toEqual([0, 5]);
    expect(r.width).toBe(25);
  });

  it('paints a tracked run a cluster at a time at its kerned pens', () => {
    const { ctx, draws } = recordingCtx();
    const r = createMarkdownRenderer(ctx, [{ text: 'AV', letterSpacing: 2 }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws.map((d) => [d.text, d.x])).toEqual([['A', 0], ['V', 7]]);
    expect(r.width).toBe(19);
  });
});

describe('createMarkdownRenderer tabs', () => {
  it('paints nothing for a tab, only its advance', () => {
    const { ctx, draws } = recordingCtx();
    const r = createMarkdownRenderer(ctx, 'a\tb', 10, Infinity, { tabSize: 0 });
    r.renderer(ctx, '', 0, 0);
    r.strokeRenderer(ctx, '', 0, 0);
    expect(draws.map((d) => d.text)).toEqual(['a', 'b', 'a', 'b']);
  });
});
