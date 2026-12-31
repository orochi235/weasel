import { afterEach, describe, expect, it } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { createMarkdownRenderer } from './markdownRenderer';
import { registerBidi } from './layout/bidi/bidiRegistry';

/** 10px a UTF-16 unit, a zero-width joiner none, with the pair `AV` kerned 5px closer. */
const kerned = (text: string): number => text.replace(/\u200d/g, '').length * 10 - (text.includes('AV') ? 5 : 0);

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
    // The soft hyphen draws nothing, so it is not drawn at all.
    expect(draws.map((d) => [d.text, d.x])).toEqual([['a', 0], ['b', 22]]);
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

  it('paints a tracked Arabic run a letter at a time, each kept in its joined form by a joiner', () => {
    release = registerBidi(bidi);
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'rtl';
    // seen joins lam; lam and alef draw one ligature; alef joins nothing after it, so meem stands apart.
    const r = createMarkdownRenderer(ctx, [{ text: 'سلام', letterSpacing: 1 }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws.map((d) => [d.text, d.x])).toEqual([['م', 0], ['\u200dلا', 11], ['س\u200d', 33]]);
    expect(r.width).toBe(44);
  });

  it('turns each letter of rotated Arabic about its own pen, in its joined form', () => {
    release = registerBidi(bidi);
    const { ctx, raw, draws, pens } = recordingCtx();
    raw.direction = 'rtl';
    createMarkdownRenderer(ctx, [{ text: 'سلام', rotate: 90 }], 10).renderer(ctx, '', 0, 0);
    expect(draws.map((d) => d.text)).toEqual(['م', '\u200dلا', 'س\u200d']);
    expect(pens).toEqual([0, 10, 30]);
  });
});

describe('createMarkdownRenderer with no bidi engine', () => {
  it('paints a tracked run of Hebrew letters alone from the right', () => {
    const { ctx, raw, draws } = recordingCtx();
    raw.direction = 'rtl';
    createMarkdownRenderer(ctx, [{ text: 'אב', letterSpacing: 1 }], 10).renderer(ctx, '', 0, 0);
    expect(draws.map((d) => [d.text, d.x])).toEqual([['ב', 0], ['א', 11]]);
  });

  it('turns Hebrew letters from the right on a context that tracks itself, whatever its direction', () => {
    const { ctx, raw, draws, pens } = recordingCtx();
    Object.assign(raw, { letterSpacing: '0px' });
    createMarkdownRenderer(ctx, [{ text: 'אב', rotate: 90 }], 10).renderer(ctx, '', 0, 0);
    expect(draws.map((d) => d.text)).toEqual(['ב', 'א']);
    expect(pens).toEqual([0, 10]);
  });

  it('keeps logical order for a run that mixes Hebrew with Latin letters or digits', () => {
    for (const text of ['אa', 'א1']) {
      const { ctx, draws } = recordingCtx();
      createMarkdownRenderer(ctx, [{ text, letterSpacing: 1 }], 10).renderer(ctx, '', 0, 0);
      expect(draws.map((d) => d.text)).toEqual([...text]);
    }
  });
});

describe('createMarkdownRenderer clusters', () => {
  // The first run's indicator pairs with the second's first, so the second's next one stands alone.
  const flags = (more: object) => [{ text: '\u{1F1FA}' }, { text: '\u{1F1F8}\u{1F1E8}x', letterSpacing: 2, ...more }];

  it('turns each cluster the layout found across runs about the pen it measured', () => {
    const { ctx, draws, pens } = recordingCtx();
    const r = createMarkdownRenderer(ctx, flags({ rotate: 90 }), 10);
    r.renderer(ctx, '', 0, 0);
    expect(draws.map((d) => d.text)).toEqual(['\u{1F1FA}', '\u{1F1F8}', '\u{1F1E8}', 'x']);
    expect(pens).toEqual([20, 42, 64]);
    expect(r.width).toBe(76);
  });

  it('steps a run whose own clusters differ from the layout\'s, even on a context that tracks itself', () => {
    const { ctx, raw } = recordingCtx();
    const painted: [string, number, string][] = [];
    Object.assign(raw, {
      letterSpacing: '0px',
      fillText(text: string, x: number) { painted.push([text, x, (raw as unknown as { letterSpacing: string }).letterSpacing]); },
    });
    createMarkdownRenderer(ctx, flags({}), 10).renderer(ctx, '', 0, 0);
    expect(painted).toEqual([
      ['\u{1F1FA}', 0, '0px'], ['\u{1F1F8}', 20, '0px'], ['\u{1F1E8}', 42, '0px'], ['x', 64, '0px'],
    ]);
  });

  it('turns rotated letters at pens measured on the whole word, so a ligature it holds keeps its advance', () => {
    const { ctx, raw, pens } = recordingCtx();
    // An ffi ligature 4px narrower than its letters.
    raw.measureText = (text: string) => ({ width: text.length * 10 - (text.includes('ffi') ? 4 : 0) });
    const r = createMarkdownRenderer(ctx, [{ text: 'office', rotate: 90 }], 10);
    r.renderer(ctx, '', 0, 0);
    expect(pens).toEqual([0, 10, 20, 26, 36, 46]);
    expect(pens[5] + 10).toBe(r.width);
  });
});
