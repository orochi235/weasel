import { afterEach, describe, expect, it, vi } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { layoutCanvasRuns } from './markdownText';
import { registerBidi, _resetBidiWarningForTests } from './layout/bidi/bidiRegistry';

const tenEach = (text: string) => text.length * 10;

describe('layoutCanvasRuns tracking', () => {
  it('tracks a cluster split across two runs once, in the run holding its last code point', () => {
    const result = layoutCanvasRuns(
      [{ text: 'e', letterSpacing: 2 }, { text: '́', letterSpacing: 2, bold: true }], Infinity, 10, tenEach,
    );
    expect(result.lines[0].runs.map((r) => r.width)).toEqual([10, 12]);
    expect(result.width).toBe(22);
  });

  it('never reports a negative width when tracking is tighter than the glyphs', () => {
    const result = layoutCanvasRuns([{ text: 'i', letterSpacing: -8 }], Infinity, 10, (t) => t.length * 3);
    expect(result.lines[0].width).toBe(0);
    expect(result.width).toBe(0);
  });

  it('measures a line that tracks back on itself to its farthest word end', () => {
    // 'ab' ends at 20 - 2 * 4 = 12 and the line at 50 - 5 * 4 = 30; at -12, 'ab' ends at -4 and the line at -10.
    const loose = layoutCanvasRuns([{ text: 'ab cd', letterSpacing: -4 }], Infinity, 10, tenEach);
    expect(loose.width).toBe(30);
    const tight = layoutCanvasRuns([{ text: 'ab cd', letterSpacing: -12 }], Infinity, 10, tenEach);
    expect(tight.width).toBe(0);
    // Narrow ' ' and 'd': 'abc' ends at 30 - 15 = 15, the line at 32 - 25 = 7.
    const narrowTail = (t: string) => [...t].reduce((w, c) => w + (c === ' ' || c === 'd' ? 1 : 10), 0);
    const backward = layoutCanvasRuns([{ text: 'abc d', letterSpacing: -5 }], Infinity, 10, narrowTail);
    expect(backward.width).toBe(15);
  });
});

describe('layoutCanvasRuns line heights', () => {
  it('holds a blank line at the size of the newline that closes it', () => {
    const result = layoutCanvasRuns([{ text: 'A\n' }, { text: '\n', fontSize: 40 }, { text: 'B' }], Infinity, 10, tenEach);
    expect(result.lines.map((l) => l.height)).toEqual([13, 52, 13]);
  });

  it('holds a line at the size of a run of white space alone', () => {
    const blank = layoutCanvasRuns([{ text: '\n', fontSize: 40 }, { text: 'Next' }], Infinity, 16, tenEach);
    expect(blank.lines[0].height).toBe(52);
    const hung = layoutCanvasRuns([{ text: 'Hi' }, { text: ' ', fontSize: 40 }], Infinity, 16, tenEach);
    expect(hung.lines[0].height).toBe(52);
    expect(hung.lines[0].width).toBe(20);
  });
});

describe('layoutCanvasRuns bidi', () => {
  let release: (() => void) | null = null;
  afterEach(() => { release?.(); release = null; });

  it('places right-to-left styled runs from the right', () => {
    release = registerBidi(bidi);
    const result = layoutCanvasRuns(
      [{ text: 'שלום', bold: true }, { text: ' עולם' }], Infinity, 10, tenEach, { direction: 'rtl' },
    );
    const runs = result.lines[0].runs.map(({ text, x, direction }) => ({ text, x, direction }));
    expect(runs).toEqual([
      { text: ' עולם', x: 0, direction: 'rtl' },
      { text: 'שלום', x: 50, direction: 'rtl' },
    ]);
  });

  it('splits a run where its level changes and keeps a left-to-right stretch reading forward', () => {
    release = registerBidi(bidi);
    const result = layoutCanvasRuns([{ text: 'ab אבג' }], Infinity, 10, tenEach, { direction: 'ltr' });
    const runs = result.lines[0].runs.map(({ text, x, direction }) => ({ text, x, direction }));
    expect(runs).toEqual([
      { text: 'ab ', x: 0, direction: 'ltr' },
      { text: 'אבג', x: 30, direction: 'rtl' },
    ]);
  });

  it('reads the base direction from the text under auto', () => {
    release = registerBidi(bidi);
    const result = layoutCanvasRuns([{ text: 'אבג', bold: true }, { text: ' דה' }], Infinity, 10, tenEach);
    expect(result.lines[0].runs.map((r) => r.text)).toEqual([' דה', 'אבג']);
  });

  it('keeps logical order and states no direction without a bidi engine', () => {
    const result = layoutCanvasRuns([{ text: 'שלום', bold: true }, { text: ' עולם' }], Infinity, 10, tenEach);
    expect(result.lines[0].runs.map((r) => [r.text, r.x, r.direction])).toEqual([['שלום', 0, undefined], [' עולם', 40, undefined]]);
  });
});

describe('layoutCanvasRuns with no bidi engine', () => {
  it('warns that right-to-left text keeps logical order', () => {
    _resetBidiWarningForTests();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      layoutCanvasRuns([{ text: 'שלום' }, { text: ' עולם', bold: true }], Infinity, 10, tenEach);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^weasel layoutCanvasRuns: .*right-to-left/));
    } finally {
      warn.mockRestore();
      _resetBidiWarningForTests();
    }
  });
});

describe('layoutCanvasRuns wrapping cost', () => {
  it('measures only the grown piece at each wrap opportunity, not the line so far', () => {
    const words = 400;
    const runs = Array.from({ length: words }, (_, i) => ({ text: 'word ', ...(i % 2 ? { bold: true } : {}) }));
    const measure = vi.fn(tenEach);
    const result = layoutCanvasRuns(runs, words * 50 - 60, 10, measure);
    expect(result.lines).toHaveLength(2);
    expect(measure.mock.calls.length).toBeLessThan(words * 6);
  });
});
