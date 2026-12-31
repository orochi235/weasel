/**
 * `fitBoxToText` sizes a pose from the layout the renderer paints, so every
 * expectation below is a number that layout produces.
 *
 * The `inter` fixture atlas is baked at size 32 and carries exactly two
 * glyphs — `A` (advance 23) and `B` (advance 22) — plus one kerning pair,
 * `A→B` at -1. At `fontSize: 32` the scale is 1, so those are world units.
 * There is no space glyph, so a space takes the `fontSize * 0.25` fallback
 * advance (8).
 */
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { registerFont, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from './test-seams';
import { fitBoxToText } from './fitBoxToText';
import { layoutTextPose } from './layout/fitting/textPoseLayout';
import type { TextPose } from './pose';

const SIZE = 32;
const STYLE = { fontFamily: 'inter', fontSize: SIZE };
const WRAP = { ...STYLE, wrap: true };
/** `fontSize * lineHeight` at the 1.2 default. */
const LINE = SIZE * 1.2;

describe('fitBoxToText', () => {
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
    return { x: 5, y: 7, width: 400, height: 1, text: 'AB', style: STYLE, ...over };
  }

  it('keeps x, y and width when growing height', () => {
    const fit = fitBoxToText(textPose());
    expect(fit.x).toBe(5);
    expect(fit.y).toBe(7);
    expect(fit.width).toBe(400);
    expect(fit.height).toBe(LINE);
  });

  it('resolves a screen-pixel font size at the view scale given', () => {
    const fit = fitBoxToText(textPose({ style: { ...STYLE, fontSize: { px: SIZE * 4 } } }), { scale: 4 });
    expect(fit.height).toBeCloseTo(LINE, 9);
  });

  it('grows height to fit wrapped content', () => {
    // 'AB AB' is 44 + 8 + 44 = 96 unwrapped; at width 60 it wraps to 2 lines.
    const fit = fitBoxToText(textPose({ width: 60, text: 'AB AB', style: WRAP }));
    expect(fit.height).toBe(2 * LINE);
  });

  it('does not wrap a node whose style declares no wrap', () => {
    const fit = fitBoxToText(textPose({ width: 60, text: 'AB AB' }));
    expect(fit.height).toBe(LINE);
  });

  it('respects vertical padding when growing height', () => {
    const fit = fitBoxToText(textPose(), { padding: { y: 4 } });
    expect(fit.height).toBe(LINE + 8);
  });

  it('subtracts horizontal padding from the wrap width', () => {
    // 'AB AB' fits on one line at 96 wide, but not once padding takes 40 of it.
    const wide = fitBoxToText(textPose({ width: 100, text: 'AB AB', style: WRAP }));
    expect(wide.height).toBe(LINE);
    const padded = fitBoxToText(textPose({ width: 100, text: 'AB AB', style: WRAP }), { padding: { x: 20 } });
    expect(padded.height).toBe(2 * LINE);
  });

  it('axis=both fits to the longest line and ignores the pose width', () => {
    const fit = fitBoxToText(textPose({ width: 9, text: 'A\nAB\nB' }), { axis: 'both' });
    // 'AB' is the longest: 23 + 22 - 1 kern = 44.
    expect(fit.width).toBe(44);
    expect(fit.height).toBe(3 * LINE);
  });

  it('axis=both adds padding on both axes', () => {
    const fit = fitBoxToText(textPose({ text: 'AB' }), { axis: 'both', padding: 6 });
    expect(fit.width).toBe(44 + 12);
    expect(fit.height).toBe(LINE + 12);
  });

  it('sizes by the kerned width, not the sum of the advances', () => {
    // Summing per character gives 23 + 22 = 45, and the painted line is 44.
    const fit = fitBoxToText(textPose({ text: 'AB' }), { axis: 'both' });
    expect(fit.width).toBe(44);
  });

  it('measures per-run sizes, which the pose-level style alone cannot', () => {
    // A second run at double the size is twice as wide.
    const plain = fitBoxToText(textPose({ text: 'AB' }), { axis: 'both' });
    const mixed = fitBoxToText(
      textPose({ text: 'AB', runs: [{ text: 'A' }, { text: 'B', fontSize: SIZE * 2 }] }),
      { axis: 'both' },
    );
    // 'B' doubles from 22 to 44, so the line is 22 wider than the plain one.
    expect(plain.width).toBe(44);
    expect(mixed.width).toBe(66);
  });

  it('fits a wrapping text in a box it lays out in without wrapping again', () => {
    // At this size and tracking the wrap's width for 'AB AB AB' and the line's
    // own sum differ in the last bits; the box is the line's.
    const pose = textPose({ text: 'AB AB AB', style: { ...WRAP, fontSize: 11, letterSpacing: 0.01 } });
    const fit = fitBoxToText(pose, { axis: 'both' });
    expect(layoutTextPose(fit).laid.lines).toHaveLength(1);
  });
});
