/**
 * The caret reads its stops off the layout the renderer paints, so every
 * expectation below is a number that layout produces.
 *
 * The `inter` fixture atlas is baked at size 32 and carries exactly two
 * glyphs — `A` (advance 23) and `B` (advance 22) — plus one kerning pair,
 * `A→B` at -1. At `fontSize: 32` the scale is 1, so those are world units.
 * There is no space glyph, so a space takes the `fontSize * 0.25` fallback
 * advance (8).
 */
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { registerFont, setFontFallbackPolicy, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFallbackForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from './test-seams';
import { caretIndexAt, textPoseContainsPoint } from './hitTest';
import type { TextPose } from './pose';
import { bidi } from '@weasel-js/bidi';
import { registerBidi } from './layout/bidi/bidiRegistry';
import { layoutTextPose } from './layout/fitting/textPoseLayout';

const pose: TextPose = { x: 10, y: 20, width: 100, height: 40, text: 'hi' };

describe('textPoseContainsPoint', () => {
  it('hits inside the rect', () => {
    expect(textPoseContainsPoint(50, 30, pose)).toBe(true);
  });

  it('misses outside the rect', () => {
    expect(textPoseContainsPoint(5, 30, pose)).toBe(false);
    expect(textPoseContainsPoint(50, 70, pose)).toBe(false);
  });

  it('treats edges as inside', () => {
    expect(textPoseContainsPoint(10, 20, pose)).toBe(true);
    expect(textPoseContainsPoint(110, 60, pose)).toBe(true);
  });

  it('respects padding', () => {
    expect(textPoseContainsPoint(8, 30, pose)).toBe(false);
    expect(textPoseContainsPoint(8, 30, pose, { padding: 4 })).toBe(true);
  });
});

describe('caretIndexAt', () => {
  const SIZE = 32;
  const STYLE = { fontFamily: 'inter', fontSize: SIZE };
  /** `fontSize * lineHeight` at the 1.2 default. */
  const LINE = SIZE * 1.2;

  beforeEach(async () => {
    _resetFontRegistryForTests();
    _resetLayoutCacheForTests();
    const encoder = new TextEncoder();
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('.json')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) });
      }
      return Promise.resolve({
        ok: true,
        blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })),
      });
    }) as typeof fetch;
    global.createImageBitmap = vi.fn().mockResolvedValue({
      width: 512, height: 512, close: vi.fn(),
    } as unknown as ImageBitmap);
    await registerFont('inter', {}, '/fonts/inter.json', '/fonts/inter.png');
    _resetLayoutCacheForTests();
  });

  function textPose(over: Partial<TextPose> = {}): TextPose {
    return { x: 0, y: 0, width: 400, height: 200, text: 'AB', style: STYLE, ...over };
  }

  it('returns 0 when clicking left of the first glyph', () => {
    expect(caretIndexAt(-50, 5, textPose())).toBe(0);
    expect(caretIndexAt(0, 5, textPose())).toBe(0);
  });

  it('snaps on the midpoint of the advance cell the layout produced', () => {
    // Kerning pulls 'B' back to 22..44, and A's cell takes the gap: 0..22.
    // Midpoints 11 and 33.
    const p = textPose();
    expect(caretIndexAt(10, 5, p)).toBe(0);
    expect(caretIndexAt(12, 5, p)).toBe(1);
    expect(caretIndexAt(32, 5, p)).toBe(1);
    expect(caretIndexAt(34, 5, p)).toBe(2);
  });

  it('places the boundary after a kerned pair where the glyph is painted', () => {
    // Per-character measurement sums 23 + 22 with no kern, putting 'B' at
    // 23..46 and its midpoint at 34.5 — so 33.5 answers 1 where the painted
    // glyph says 2.
    const p = textPose();
    expect(caretIndexAt(33.5, 5, p)).toBe(2);
    // And the kerned line is a unit narrower than the unkerned sum, so the
    // end-of-line stop moves with it.
    expect(caretIndexAt(44.5, 5, p)).toBe(2);
  });

  it('honors a per-run font size', () => {
    // 'A' at 32 advances 23; 'B' at 64 advances 44, and the kern between them
    // scales with the *left* glyph's size, so it is still -1.
    const p = textPose({
      text: 'AB',
      runs: [
        { text: 'A' },
        { text: 'B', fontSize: 64 },
      ],
    });
    // 'B' spans 22..66, midpoint 44 — a uniform-size walk would put it at 33.
    expect(caretIndexAt(40, 5, p)).toBe(1);
    expect(caretIndexAt(46, 5, p)).toBe(2);
  });

  it('returns the end offset past the last line', () => {
    const p = textPose();
    expect(caretIndexAt(999, 5, p)).toBe(2);
    expect(caretIndexAt(5, 999, p)).toBe(2);
  });

  it('maps clicks on wrapped lines through their own offsets', () => {
    // 'AB AB' in a 50-wide box: 'AB ' is 52 wide with the fallback space, and
    // the next word's 44 does not fit, so the second 'AB' starts at offset 3.
    const p = textPose({ text: 'AB AB', width: 50, style: { ...STYLE, wrap: true } });
    expect(caretIndexAt(0, LINE + 5, p)).toBe(3);
    expect(caretIndexAt(12, LINE + 5, p)).toBe(4);
    expect(caretIndexAt(0, 5, p)).toBe(0);
  });

  it('returns the end of text ending in a line break for a click below the last line', () => {
    expect(caretIndexAt(0, 999, textPose({ text: 'AB\n' }))).toBe(3);
  });

  it('maps clicks on a forced line break', () => {
    const p = textPose({ text: 'AB\nAB' });
    expect(caretIndexAt(0, LINE + 5, p)).toBe(3);
    expect(caretIndexAt(999, 5, p)).toBe(2);
  });

  it('steps the caret by advance + tracking when letterSpacing is set', () => {
    // Tracking lands after every code point, so 'A' spans 0..27 (23 + 4) and
    // 'B' 26..53. Midpoints 13.5 and 39.5.
    const p = textPose({ style: { ...STYLE, letterSpacing: 4 } });
    expect(caretIndexAt(12, 5, p)).toBe(0);
    expect(caretIndexAt(15, 5, p)).toBe(1);
    expect(caretIndexAt(38, 5, p)).toBe(1);
    expect(caretIndexAt(41, 5, p)).toBe(2);
  });

  it('reads a cell that tracking carries back past its pen from its left edge', () => {
    // 'A' advances 23 - 27 = -4, so its cell runs from its pen at 0 back to -4.
    const p = textPose({ text: 'A', style: { ...STYLE, letterSpacing: -27 } });
    expect(caretIndexAt(-1, 5, p)).toBe(0);
    expect(caretIndexAt(-3, 5, p)).toBe(1);
  });

  it('returns the offset of the cell reaching farthest right for a click past the line', () => {
    // At -12 the cells are 'A' 0..11, the space 11 back to 7, and 'A' 7..18: the space starts
    // rightmost, but the last 'A' reaches farther.
    const p = textPose({ text: 'A A', style: { ...STYLE, letterSpacing: -12 } });
    expect(caretIndexAt(30, 5, p)).toBe(3);
  });

  it('honors right alignment when computing the line anchor', () => {
    // 'AB' is 44 wide, right-aligned in a 100-wide pose → spans 56..100, with
    // the A/B boundary's midpoint at 56 + 11 = 67.
    const p = textPose({ width: 100, style: { ...STYLE, align: 'right' } });
    expect(caretIndexAt(50, 5, p)).toBe(0);
    expect(caretIndexAt(66, 5, p)).toBe(0);
    expect(caretIndexAt(68, 5, p)).toBe(1);
  });

  it('shifts with verticalAlign, which the pose-relative line math ignored', () => {
    // One 38.4-tall line bottom-aligned in a 200-tall box sits at y 161.6..200,
    // so a click at y = 5 is above the text, not on its first line.
    const p = textPose({ text: 'AB\nAB', verticalAlign: 'bottom' });
    expect(caretIndexAt(999, 5, p)).toBe(0);
    expect(caretIndexAt(999, 199, p)).toBe(5);
  });

  it('wraps only when the style declares it', () => {
    const p = textPose({ text: 'AB AB', width: 50 });
    // Unwrapped, everything is on line 0 — so there is no second line to click.
    expect(caretIndexAt(60, 5, p)).toBe(3);
    expect(caretIndexAt(0, LINE + 5, p)).toBe(5);
    const wrapped = textPose({ text: 'AB AB', width: 50, style: { ...STYLE, wrap: true } });
    expect(caretIndexAt(0, LINE + 5, wrapped)).toBe(3);
  });

  it('aligns within the pose width', () => {
    // Centered 'AB' (44 wide) in the 400-wide box starts at 178; A's midpoint
    // is 189.5.
    const p = textPose({ style: { ...STYLE, align: 'center' } });
    expect(caretIndexAt(188, 5, p)).toBe(0);
    expect(caretIndexAt(191, 5, p)).toBe(1);
  });

  it('snaps across the whole of what one source character drew, never inside it', async () => {
    // The fixture plus an `S` (advance 20), registered as its own family.
    const caps = {
      ...FIXTURE_FONT,
      chars: [...FIXTURE_FONT.chars, { ...FIXTURE_FONT.chars[0], id: 83, xadvance: 20 }],
    };
    const prior = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(caps) })
      : prior(url))) as typeof fetch;
    await registerFont('caps', {}, '/fonts/caps.json', '/fonts/caps.png');
    _resetLayoutCacheForTests();

    // 'AßB' uppercased draws A 0..23, S 23..43, S 43..63, B 63..85. Both S
    // cells are the ß, so the stop between them is not a stop: the caret
    // snaps on the pair's midpoint (43) to one side of the ß or the other.
    const p = textPose({
      text: 'AßB', style: { fontFamily: 'caps', fontSize: SIZE, textTransform: 'uppercase' },
    });
    expect(caretIndexAt(38, 5, p)).toBe(1);
    expect(caretIndexAt(48, 5, p)).toBe(2);
    expect(caretIndexAt(70, 5, p)).toBe(2);
    expect(caretIndexAt(80, 5, p)).toBe(3);
  });

  it('never stops between a letter and the mark combined onto it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // `A` + U+0301 is one character to a reader. The mark's cell opens where
    // `A`'s closes (23), so a click in `A`'s right half used to stop at 1.
    const p = textPose({ text: 'A\u0301B' });
    expect(caretIndexAt(5, 5, p)).toBe(0);
    expect(caretIndexAt(20, 5, p)).toBe(2);
    warn.mockRestore();
  });

  it('never stops between a letter and its mark when a run boundary falls between them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const p = textPose({ text: 'ÁB', runs: [{ text: 'A' }, { text: '́B', underline: true }] });
    expect(caretIndexAt(5, 5, p)).toBe(0);
    expect(caretIndexAt(20, 5, p)).toBe(2);
    warn.mockRestore();
  });

  it('spans a letter and its zero-width mark to the kerned glyph after them, not past it', async () => {
    // A face whose acute has no advance: `A` takes the -1 kern into `B`, so
    // its cell is 0..22, while the mark sits at 23, where `A`'s glyph ends.
    const marked = {
      ...FIXTURE_FONT,
      chars: [
        ...FIXTURE_FONT.chars,
        { id: 0x301, x: 64, y: 0, width: 6, height: 6, xoffset: -8, yoffset: 0, xadvance: 0, page: 0 },
      ],
    };
    const fetchFixture = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(marked) })
      : fetchFixture(url))) as typeof fetch;
    await registerFont('marked', {}, '/fonts/marked.json', '/fonts/marked.png');
    _resetLayoutCacheForTests();
    const p = textPose({ text: 'A\u0301B', style: { fontFamily: 'marked', fontSize: SIZE } });
    // The cluster's midpoint is 11; spanning 0..23 put it at 11.5.
    expect(caretIndexAt(10.75, 5, p)).toBe(0);
    expect(caretIndexAt(11.25, 5, p)).toBe(2);
  });

  it('reaches a stop inside a cell that tracking set the next one back over', () => {
    // 'A' advances 23 - 13 = 10 and the second 'A' 23 - 29 = -6, so the pens are 0, 10 and 4: the second cell runs
    // from 10 back to 4, inside the first, and its end stop at 4 is the only place offset 2 is.
    const p = textPose({
      text: 'AA', runs: [{ text: 'A', letterSpacing: -13 }, { text: 'A', letterSpacing: -29 }],
    });
    expect(caretIndexAt(4, 5, p)).toBe(2);
    expect(caretIndexAt(1, 5, p)).toBe(0);
    expect(caretIndexAt(9, 5, p)).toBe(1);
  });

  it('spans every cell one source character drew, wherever tracking carries them', async () => {
    const caps = {
      ...FIXTURE_FONT,
      chars: [...FIXTURE_FONT.chars, { ...FIXTURE_FONT.chars[0], id: 83, xadvance: 20 }],
    };
    const prior = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(caps) })
      : prior(url))) as typeof fetch;
    await registerFont('caps', {}, '/fonts/caps.json', '/fonts/caps.png');
    _resetLayoutCacheForTests();
    // Each S advances 20 - 25 = -5: pens at 0 and -5, so the ß's caret cell runs from 0 back to -10.
    const p = textPose({
      text: '\u00df', style: { fontFamily: 'caps', fontSize: SIZE, textTransform: 'uppercase', letterSpacing: -25 },
    });
    expect(caretIndexAt(-2, 5, p)).toBe(0);
    expect(caretIndexAt(-8, 5, p)).toBe(1);
  });

  it('clamps a click above the text to 0, though the leading run is not laid out yet', async () => {
    setFontFallbackPolicy('none');
    const declared = registerFont('slow', {}, '/fonts/slow.json', '/fonts/slow.png', { lazy: true }).catch(() => {});
    try {
      _resetLayoutCacheForTests();
      const p = textPose({ text: 'ABAB', runs: [{ text: 'AB', fontFamily: 'slow' }, { text: 'AB' }] });
      expect(layoutTextPose(p).laid.lines[0]!.cells[0]!.srcIndex).toBe(2);
      expect(caretIndexAt(5, -50, p)).toBe(0);
    } finally {
      await declared;
      _resetFallbackForTests();
    }
  });

  it('stops on the side of the character under the pointer where the direction changes', async () => {
    // The fixture plus א and ב, advance 20 each. 'AאבB' paints A 0..23, then
    // ב 23..43 and א 43..63, then B 63..85.
    const hebrew = {
      ...FIXTURE_FONT,
      chars: [
        ...FIXTURE_FONT.chars,
        { ...FIXTURE_FONT.chars[0], id: 0x5d0, xadvance: 20 },
        { ...FIXTURE_FONT.chars[0], id: 0x5d1, xadvance: 20 },
      ],
    };
    const prior = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(hebrew) })
      : prior(url))) as typeof fetch;
    await registerFont('hebrew', {}, '/fonts/hebrew.json', '/fonts/hebrew.png');
    const unregister = registerBidi(bidi);
    try {
      const p = textPose({ text: 'A\u05d0\u05d1B', style: { fontFamily: 'hebrew', fontSize: SIZE } });
      // A's right half is after A; א's right half is before א. Both are 1,
      // which a sweep that looked only at the next cell never answered.
      expect(caretIndexAt(18, 5, p)).toBe(1);
      expect(caretIndexAt(25, 5, p)).toBe(3);
      expect(caretIndexAt(45, 5, p)).toBe(2);
      expect(caretIndexAt(58, 5, p)).toBe(1);
      expect(caretIndexAt(66, 5, p)).toBe(3);
    } finally {
      unregister();
    }
  });
});
