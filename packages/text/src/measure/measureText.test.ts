import { describe, expect, it } from 'vitest';
import { measureText, measuredWidth } from './measureText';
import { DEFAULT_TEXT_STYLE } from '../textStyle';

/** Stub ctx where each char is 10 wide. */
function makeCtx(charWidth = 10): CanvasRenderingContext2D {
  return {
    measureText: (s: string) => ({ width: s.length * charWidth }) as TextMetrics,
  } as unknown as CanvasRenderingContext2D;
}

describe('measureText', () => {
  it('returns single line when text fits', () => {
    const ctx = makeCtx();
    const r = measureText(ctx, 'hello', 1000, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['hello']);
  });

  it('greedy-wraps on whitespace at maxWidth', () => {
    const ctx = makeCtx();
    // "the quick brown" is 15 chars => 150px. width 100 => "the quick" then "brown".
    const r = measureText(ctx, 'the quick brown', 100, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['the quick', 'brown']);
  });

  it('hangs a trailing tab off a wrapped line as it does a space', () => {
    const ctx = makeCtx();
    // "the quick" is 90 wide; the tab after it hangs, so both still fit in 100.
    const r = measureText(ctx, 'the quick\tbrown', 100, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['the quick', 'brown']);
  });

  it('runs a tab to the next stop, eight spaces apart by default', () => {
    const r = measureText(makeCtx(), 'ab\tcd\n\tef\n\ngh', 1000, DEFAULT_TEXT_STYLE);
    expect(r.spans).toEqual([
      [{ text: 'ab', x: 0 }, { text: 'cd', x: 80 }],
      [{ text: 'ef', x: 80 }],
      [],
      [{ text: 'gh', x: 0 }],
    ]);
  });

  it('takes its stops from the style\'s tab size, tracked spaces wide', () => {
    const style = { ...DEFAULT_TEXT_STYLE, tabSize: 4, letterSpacing: 2 };
    expect(measureText(makeCtx(), 'ab\tcd', 1000, style).spans[0]).toEqual([
      { text: 'ab', x: 0 }, { text: 'cd', x: 48 },
    ]);
  });

  it('wraps by the width a tab takes on its line', () => {
    // Read as one space the line is 90 wide and fits; set to its stop, `gh` ends at 100.
    expect(measureText(makeCtx(), 'abcdef\tgh', 95, DEFAULT_TEXT_STYLE).lines).toEqual(['abcdef', 'gh']);
    expect(measureText(makeCtx(), 'abcdef\tgh', 100, DEFAULT_TEXT_STYLE).lines).toEqual(['abcdef\tgh']);
  });

  it('preserves explicit newlines as line breaks', () => {
    const ctx = makeCtx();
    const r = measureText(ctx, 'a\nb\nc', 1000, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['a', 'b', 'c']);
  });

  it('preserves blank lines from double newlines', () => {
    const ctx = makeCtx();
    const r = measureText(ctx, 'a\n\nb', 1000, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['a', '', 'b']);
  });

  it('emits a long word that exceeds maxWidth on its own line', () => {
    const ctx = makeCtx();
    const r = measureText(ctx, 'short superlongword end', 80, DEFAULT_TEXT_STYLE);
    expect(r.lines).toEqual(['short', 'superlongword', 'end']);
  });

  it('reports lineStarts pointing into the original text', () => {
    const ctx = makeCtx();
    // 'the quick brown' wraps to ['the quick', 'brown'] at maxWidth 100 (ten-char
    // 'the quick' is 90, adding ' brown' overflows). 'brown' starts at index 10.
    const wrap = measureText(ctx, 'the quick brown', 100, DEFAULT_TEXT_STYLE);
    expect(wrap.lineStarts).toEqual([0, 10]);

    // Explicit newlines: each paragraph's start advances past the '\n'.
    const para = measureText(ctx, 'a\nbc\nd', 1000, DEFAULT_TEXT_STYLE);
    expect(para.lines).toEqual(['a', 'bc', 'd']);
    expect(para.lineStarts).toEqual([0, 2, 5]);

    // Blank lines preserved with the right offset.
    const blank = measureText(ctx, 'a\n\nb', 1000, DEFAULT_TEXT_STYLE);
    expect(blank.lineStarts).toEqual([0, 2, 3]);
  });

  it('lays out no line for empty text or after a trailing hard break, as layoutRuns does', () => {
    const ctx = makeCtx();
    expect(measureText(ctx, '', 1000, DEFAULT_TEXT_STYLE).lines).toEqual([]);
    expect(measureText(ctx, 'a\n', 1000, DEFAULT_TEXT_STYLE).lines).toEqual(['a']);
  });

  it('reports total height as lines * fontSize * lineHeight', () => {
    const ctx = makeCtx();
    const r = measureText(ctx, 'a\nb\nc', 1000, {
      ...DEFAULT_TEXT_STYLE,
      fontSize: 20,
      lineHeight: 1.5,
    });
    expect(r.height).toBe(3 * 20 * 1.5);
  });
});

describe('measureText — tracking', () => {
  it('counts tracking toward the wrap decision', () => {
    // Untracked, "the quick" is 9 chars = 90px and fits in 100. With 2 units
    // of tracking per code point it is 108 and does not — the same rule
    // `layoutRuns` (the path that actually paints) applies, so the two agree
    // on where the line breaks.
    const ctx = makeCtx();
    const style = { ...DEFAULT_TEXT_STYLE, letterSpacing: 2 };
    expect(measureText(ctx, 'the quick brown', 100, style).lines).toEqual([
      'the', 'quick', 'brown',
    ]);
  });

  it('counts trailing tracking, as CSS does', () => {
    // 'ab cd' is 50px of glyphs + 5 * 2 tracking = 60, the last unit trailing.
    const ctx = makeCtx();
    const style = { ...DEFAULT_TEXT_STYLE, letterSpacing: 2 };
    expect(measureText(ctx, 'ab cd', 60, style).lines).toEqual(['ab cd']);
    expect(measureText(ctx, 'ab cd', 59, style).lines).toEqual(['ab', 'cd']);
  });
});

describe('measuredWidth — tracking per grapheme cluster', () => {
  // Glyph width is stubbed to 0 so the result is the tracking alone.
  const ctx = makeCtx(0);
  const style = { ...DEFAULT_TEXT_STYLE, letterSpacing: 4 };

  it('tracks a base and its combining mark once, as CSS does', () => {
    expect(measuredWidth(ctx, 'e\u0301x', style)).toBe(2 * 4);
  });

  it('tracks an astral character once, not per UTF-16 unit', () => {
    expect(measuredWidth(ctx, '\u{1F600}x', style)).toBe(2 * 4);
  });

  it.each(['\u200b', '\u2060', '\ufeff', '\u00ad'])('does not track a cluster of only %j, which draws nothing', (mark) => {
    expect(measuredWidth(ctx, `a${mark}b`, style)).toBe(2 * 4);
  });

  it('tracks a visible cluster that ends in a zero-width joiner', () => {
    expect(measuredWidth(ctx, 'A\u200d', style)).toBe(4);
  });

  it('tracks a ZWJ sequence once', () => {
    expect(measuredWidth(ctx, '\u{1F468}\u200D\u{1F469}', style)).toBe(4);
  });
});

describe('measureText — a context that tracks itself', () => {
  /** A context whose own `letterSpacing` widens every character, as a browser's does. */
  function spacedCtx(spacing: string): CanvasRenderingContext2D {
    const ctx = {
      letterSpacing: spacing,
      measureText(s: string) { return { width: s.length * (10 + parseFloat(ctx.letterSpacing)) } as TextMetrics; },
    };
    return ctx as unknown as CanvasRenderingContext2D;
  }
  const style = { ...DEFAULT_TEXT_STYLE, letterSpacing: 2 };

  it('adds the style\'s tracking alone, not the context\'s too', () => {
    const ctx = spacedCtx('2px');
    expect(measuredWidth(ctx, 'ab', style)).toBe(24);
    expect(ctx.letterSpacing).toBe('2px');
  });

  it('wraps and sets tab stops by the style\'s tracking alone', () => {
    const ctx = spacedCtx('2px');
    // 'ab cd' is 50 of glyphs and 10 of tracking: it fits in 60.
    expect(measureText(ctx, 'ab cd', 60, style).lines).toEqual(['ab cd']);
    expect(measureText(ctx, 'ab\tcd', 1000, { ...style, tabSize: 4 }).spans[0]).toEqual([
      { text: 'ab', x: 0 }, { text: 'cd', x: 48 },
    ]);
    expect(ctx.letterSpacing).toBe('2px');
  });
});

describe('measureText — textTransform', () => {
  it('wraps and paints the transformed text, its line starts in the source', () => {
    const style = { ...DEFAULT_TEXT_STYLE, textTransform: 'uppercase' as const };
    // 'STRASSE HEUTE' is 130 wide where the source is 120.
    const r = measureText(makeCtx(), 'straße heute', 125, style);
    expect(r.lines).toEqual(['STRASSE', 'HEUTE']);
    expect(r.spans).toEqual([[{ text: 'STRASSE', x: 0 }], [{ text: 'HEUTE', x: 0 }]]);
    expect(r.lineStarts).toEqual([0, 7]);
  });
});

describe('measureText — a soft hyphen after a tab', () => {
  it('measures the hyphen in the stretch after the tab, as it is painted', () => {
    // Letters 10 wide, a soft hyphen 0, a hyphen 5; measured beside a tab, a
    // hyphen kerns 5 closer, which the stretch `b‐` painted alone never does.
    const width = (s: string) => [...s].reduce((w, c) => w + (c === '\u00ad' ? 0 : c === '‐' ? 5 : 10), 0)
      - (s.includes('\t') && s.includes('‐') ? 5 : 0);
    const ctx = { measureText: (s: string) => ({ width: width(s) }) } as unknown as CanvasRenderingContext2D;
    // The tab runs `b` out to 80, so `b‐` ends at 95, past 92: the line ends at the tab.
    expect(measureText(ctx, 'x \tb\u00adcd', 92, DEFAULT_TEXT_STYLE).lines).toEqual(['x', 'b\u00adcd']);
  });
});
