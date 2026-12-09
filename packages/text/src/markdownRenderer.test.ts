import { afterEach, describe, expect, it } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { createMarkdownRenderer } from './markdownRenderer';
import { registerBidi } from './layout/bidiRegistry';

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

  it('steps no tracking past a soft hyphen it paints with the letter before it', () => {
    const { ctx, draws } = recordingCtx();
    const r = createMarkdownRenderer(ctx, [{ text: 'a\u00adb', letterSpacing: 2 }], 10);
    r.renderer(ctx, '', 0, 0);
    // The soft hyphen is transparent to joining, so it is drawn with the 'a' it follows.
    expect(draws.map((d) => [d.text, d.x])).toEqual([['a\u00ad', 0], ['b', 22]]);
    expect(r.width).toBe(34);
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

describe('createMarkdownRenderer fills', () => {
  it('paints a run and its rules in its own fill, and nothing inside a run whose fill is null', () => {
    const { ctx, raw } = recordingCtx();
    const fills: string[] = [];
    raw.fillText = (text: string) => { fills.push(`${text} ${raw.fillStyle}`); };
    raw.fillRect = () => { fills.push(`rule ${raw.fillStyle}`); };
    const r = createMarkdownRenderer(ctx, [
      { text: 'a', fill: { paint: { kind: 'solid', color: '#ff0000' } }, underline: true },
      { text: 'b', fill: null, underline: true },
      { text: 'c' },
    ], 10);
    r.renderer(ctx, '', 0, 0);
    expect(fills).toEqual(['a #ff0000', 'rule #ff0000', 'c #FFFFFF']);
  });
});

describe('createMarkdownRenderer alignment', () => {
  it('anchors start and end alignment by the direction an inherit context resolves to', () => {
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'inherit';
    // As a canvas inside a right-to-left element measures: 'start' sets text to the left of its pen.
    raw.measureText = (text: string) => {
      const width = kerned(text);
      const start = raw.textAlign === 'start';
      return { width, actualBoundingBoxLeft: start ? width : 0, actualBoundingBoxRight: start ? 0 : width };
    };
    const r = createMarkdownRenderer(ctx, 'ab', 10);
    raw.textAlign = 'start';
    r.renderer(ctx, '', 100, 0);
    raw.textAlign = 'end';
    r.renderer(ctx, '', 100, 0);
    expect(draws.map((d) => d.x)).toEqual([80, 100]);
    expect(raw.textAlign).toBe('end');
  });
});

describe('createMarkdownRenderer bidi', () => {
  let release: (() => void) | null = null;
  afterEach(() => { release?.(); release = null; });

  it('paints right-to-left styled runs from the right, each under its own direction', () => {
    release = registerBidi(bidi);
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'rtl';
    const r = createMarkdownRenderer(ctx, [{ text: 'שלום', bold: true }, { text: ' עולם' }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws).toEqual([
      { text: ' עולם', x: 0, direction: 'rtl' },
      { text: 'שלום', x: 50, direction: 'rtl' },
    ]);
    expect(raw.direction).toBe('rtl');
  });

  it('paints a tracked right-to-left run a cluster at a time from the right', () => {
    release = registerBidi(bidi);
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'rtl';
    const r = createMarkdownRenderer(ctx, [{ text: 'אב', letterSpacing: 1 }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws.map((d) => [d.text, d.x])).toEqual([['ב', 0], ['א', 11]]);
  });

  it('paints a tracked Arabic run a joined stretch at a time, so its letters keep their joined forms', () => {
    release = registerBidi(bidi);
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'rtl';
    // seen, lam and alef join; alef joins nothing after it, so meem stands apart.
    const r = createMarkdownRenderer(ctx, [{ text: 'سلام', letterSpacing: 1 }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws.map((d) => [d.text, d.x])).toEqual([['م', 0], ['سلا', 11]]);
    expect(r.width).toBe(44);
  });
});
