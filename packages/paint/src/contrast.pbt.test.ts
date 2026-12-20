import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { rgbaToHex } from './color';
import { contrastLineColor, contrastRatio, luminanceContrast, relativeLuminance, wcagLevels } from './contrast';
import { srgbU8ToOklab } from './colorSpaces';
import { parseHexBytes } from './hex';
import { hexColor, rgb, runs, unit } from './pbt.fixture';

const RUNS = runs(300);
const opaque = rgb.map((c) => rgbaToHex(c));

describe('contrastRatio, property', () => {
  it('is symmetric for opaque colors, 1 between equals, and in [1, 21]', async () => {
    await fc.assert(fc.property(opaque, opaque, (a, b) => {
      const ab = contrastRatio(a, b)!;
      expect(ab).toBeGreaterThanOrEqual(1);
      expect(ab).toBeLessThanOrEqual(21);
      expect(Math.abs(ab - contrastRatio(b, a)!)).toBeLessThan(1e-12);
      expect(contrastRatio(a, a)).toBe(1);
    }), RUNS);
  });

  it('rates black on white highest: no pair beats it', async () => {
    const top = contrastRatio('#000', '#fff')!;
    expect(Math.abs(top - 21)).toBeLessThan(1e-9);
    await fc.assert(fc.property(opaque, opaque, (a, b) => {
      expect(contrastRatio(a, b)!).toBeLessThanOrEqual(top);
      expect(Math.max(contrastRatio(a, '#000')!, contrastRatio(a, '#fff')!)).toBeGreaterThanOrEqual(Math.sqrt(21) - 1e-9);
    }), RUNS);
  });

  it('lays a translucent foreground over the background: transparent reads as the background itself', async () => {
    await fc.assert(fc.property(opaque, hexColor, (bg, fg) => {
      const clear = `${fg.text.slice(0, 7)}00`;
      expect(contrastRatio(clear, bg)).toBe(1);
      const r = contrastRatio(fg.text, bg)!;
      expect(r >= 1 && r <= 21).toBe(true);
    }), RUNS);
  });

  it('agrees with luminanceContrast, which orders its arguments itself', async () => {
    await fc.assert(fc.property(rgb, rgb, (a, b) => {
      const la = relativeLuminance(...a);
      const lb = relativeLuminance(...b);
      expect(la >= -1e-15 && la <= 1 + 1e-15).toBe(true);
      expect(luminanceContrast(la, lb)).toBe(luminanceContrast(lb, la));
    }), RUNS);
  });

  it('passes AAA only where it passes AA, and large text only more easily', async () => {
    await fc.assert(fc.property(fc.double({ min: 1, max: 21, noNaN: true }), (ratio) => {
      const small = wcagLevels(ratio, false);
      const large = wcagLevels(ratio, true);
      if (small.aaa) expect(small.aa).toBe(true);
      if (large.aaa) expect(large.aa).toBe(true);
      if (small.aa) expect(large.aa).toBe(true);
      if (small.aaa) expect(large.aaa).toBe(true);
    }), RUNS);
  });
});

describe('contrastLineColor, property', () => {
  it('moves lightness strength away from the nearer end, to the byte, and writes #rrggbb', async () => {
    await fc.assert(fc.property(hexColor, unit, ({ text }, strength) => {
      const line = contrastLineColor(text, strength);
      expect(line).toMatch(/^#[0-9a-f]{6}$/);
      const [L] = srgbU8ToOklab(...(parseHexBytes(text)!.slice(0, 3) as [number, number, number]));
      const [M] = srgbU8ToOklab(...(parseHexBytes(line)!.slice(0, 3) as [number, number, number]));
      // Bytes round the step: a byte is worth about 0.01 of lightness, but near black one byte spans 0.067.
      const target = L > 0.5 ? Math.max(0, L - strength) : Math.min(1, L + strength);
      const tol = target < 0.1 ? 0.07 : 0.01;
      if (L > 0.5) expect(M).toBeLessThanOrEqual(L + tol);
      else expect(M).toBeGreaterThanOrEqual(L - tol);
      expect(Math.abs(M - target)).toBeLessThanOrEqual(tol);
    }), RUNS);
  });
});
