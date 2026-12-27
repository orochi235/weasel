import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  hexToOklchDeg, interpolateSrgb, lerpColorArray, lerpOklch, linearSrgbToOklab, linearToSrgb,
  oklabToLinearSrgb, oklabToOklch, oklabToSrgbClipped, oklabToSrgbU8, oklchDegToHex, oklchToOklab, srgbToLinear,
  srgbU8ToOklab, type ColorSpace,
} from './colorSpaces';
import { lerpHueDeg } from './hue';
import { shortArc } from './shortArc';
import { byte, hexColor, hueDeg, maxDiff, rgb, rgba, runs, tally, timeoutFor, unit } from './pbt.fixture';

const RUNS = runs(300);
const SPACES: ColorSpace[] = ['rgb', 'srgb-linear', 'oklab', 'oklch', 'hsl'];
const space = fc.constantFrom(...SPACES);

describe('sRGB transfer, property', () => {
  it('linearToSrgb undoes srgbToLinear, either side of zero', async () => {
    await fc.assert(fc.property(fc.double({ min: -2, max: 2, noNaN: true }), (c) => {
      expect(Math.abs(linearToSrgb(srgbToLinear(c)) - c)).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(c)));
      expect(srgbToLinear(-c) === -srgbToLinear(c)).toBe(true);
    }), RUNS);
  });

  it('is monotone', async () => {
    await fc.assert(fc.property(fc.double({ min: -2, max: 2, noNaN: true }), fc.double({ min: -2, max: 2, noNaN: true }), (a, b) => {
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      expect(srgbToLinear(lo)).toBeLessThanOrEqual(srgbToLinear(hi));
      expect(linearToSrgb(lo)).toBeLessThanOrEqual(linearToSrgb(hi));
    }), RUNS);
  });
});

describe('OKLab, property', () => {
  it('carries an in-gamut linear color through OKLab and back', async () => {
    await fc.assert(fc.property(rgb, ([r, g, b]) => {
      const back = oklabToLinearSrgb(...linearSrgbToOklab(r, g, b));
      expect(maxDiff(back, [r, g, b])).toBeLessThan(1e-6);
    }), RUNS);
  });

  it('carries every 8-bit color through OKLab and back to its own bytes', async () => {
    await fc.assert(fc.property(byte, byte, byte, (r, g, b) => {
      expect(oklabToSrgbU8(...srgbU8ToOklab(r, g, b))).toEqual([r, g, b]);
    }), { ...RUNS, numRuns: RUNS.numRuns * 10 });
  }, timeoutFor(300, 0.5));

  it('clips any OKLab color to whole bytes', async () => {
    const wide = fc.double({ min: -2, max: 2, noNaN: true });
    await fc.assert(fc.property(wide, wide, wide, (L, A, B) => {
      for (const v of oklabToSrgbU8(L, A, B)) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v >= 0 && v <= 255).toBe(true);
      }
    }), RUNS);
  });

  it('clips to the most chroma the gamut holds below the one asked for', async () => {
    const hue = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
    await fc.assert(fc.property(fc.double({ min: 0.1, max: 0.99, noNaN: true }), hue, unit, (L, h, u) => {
      const [r, g, b] = oklabToSrgbClipped(...oklchToOklab(L, 0.4, h));
      const [, kept] = oklabToOklch(...linearSrgbToOklab(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)));
      const past = kept + 1e-3 + (0.4 - kept) * u;
      expect(oklabToLinearSrgb(...oklchToOklab(L, past, h)).some((c) => c < 0 || c > 1)).toBe(true);
    }), RUNS);
  });

  it('turns OKLab into OKLCh and back', async () => {
    const ab = fc.double({ min: -0.5, max: 0.5, noNaN: true });
    await fc.assert(fc.property(unit, ab, ab, (L, A, B) => {
      const [l, C, h] = oklabToOklch(L, A, B);
      expect(C).toBeGreaterThanOrEqual(0);
      expect(Math.abs(h)).toBeLessThanOrEqual(Math.PI);
      expect(maxDiff(oklchToOklab(l, C, h), [L, A, B])).toBeLessThan(1e-15);
    }), RUNS);
  });

  it('reads back the hex oklchDegToHex writes from hexToOklchDeg', async () => {
    await fc.assert(fc.property(hexColor, ({ text }) => {
      const { L, C, H } = hexToOklchDeg(text);
      expect(H >= 0 && H < 360).toBe(true);
      expect(oklchDegToHex(L, C, H)).toBe(text.slice(0, 7).toLowerCase());
    }), RUNS);
  });

  it('lerpOklch keeps both ends, and its hue moves by the shorter arc', async () => {
    const lch = fc.tuple(unit, fc.double({ min: 0, max: 0.4, noNaN: true }), fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }));
    await fc.assert(fc.property(lch, lch, unit, (a, b, t) => {
      const at0 = lerpOklch(a, b, 0);
      const at1 = lerpOklch(a, b, 1);
      expect(at0[0]).toBe(a[0]);
      expect(at0[1]).toBe(a[1]);
      expect(Math.abs(at1[0] - b[0])).toBeLessThan(1e-15);
      expect(Math.abs(at1[1] - b[1])).toBeLessThan(1e-15);
      const mid = lerpOklch(a, b, t);
      const from = a[1] < 1e-4 ? b[2] : a[2];
      expect(Math.abs(shortArc(mid[2] - from))).toBeLessThanOrEqual(Math.PI * t + 1e-12);
    }), RUNS);
  });
});

describe('hue arcs, property', () => {
  it('lerpHueDeg starts and ends at its hues, in [0, 360), along the arc it names', async () => {
    const t = tally();
    await fc.assert(fc.property(hueDeg, hueDeg, unit, fc.constantFrom('shorter', 'longer') as fc.Arbitrary<'shorter' | 'longer'>, (h1, h2, u, method) => {
      const wrap = (h: number): number => ((h % 360) + 360) % 360;
      const near = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);
      expect(near(lerpHueDeg(h1, h2, 0, method), wrap(h1))).toBeLessThan(1e-9);
      expect(near(lerpHueDeg(h1, h2, 1, method), wrap(h2))).toBeLessThan(1e-9);
      const mid = lerpHueDeg(h1, h2, u, method);
      expect(mid >= 0 && mid < 360, `${mid}`).toBe(true);
      const d = Math.abs(wrap(h2) - wrap(h1));
      const gap = Math.min(d, 360 - d);
      const arc = method === 'shorter' || gap <= 1e-6 ? gap : 360 - gap;
      t.count(method);
      expect(near(mid, wrap(h1))).toBeLessThanOrEqual(arc * u + 1e-6);
      expect(near(mid, wrap(h2))).toBeLessThanOrEqual(arc * (1 - u) + 1e-6);
    }), RUNS);
    t.atLeast('shorter', 1);
    t.atLeast('longer', 1);
  });

  it('shortArc lands in [-π, π], a whole number of turns from where it started', async () => {
    await fc.assert(fc.property(fc.double({ min: -100, max: 100, noNaN: true }), (dh) => {
      const r = shortArc(dh);
      expect(Math.abs(r)).toBeLessThanOrEqual(Math.PI);
      const turns = (dh - r) / (2 * Math.PI);
      expect(Math.abs(turns - Math.round(turns))).toBeLessThan(1e-12);
    }), RUNS);
  });
});

describe('interpolateSrgb, property', () => {
  it('starts at from and ends at to, in every space', async () => {
    await fc.assert(fc.property(rgb, rgb, space, (a, b, s) => {
      expect(maxDiff(interpolateSrgb(a, b, 0, s), a)).toBeLessThan(1e-5);
      expect(maxDiff(interpolateSrgb(a, b, 1, s), b)).toBeLessThan(1e-5);
    }), RUNS);
  });

  it('holds a color still when both ends are it', async () => {
    await fc.assert(fc.property(rgb, unit, space, fc.constantFrom('shorter', 'longer') as fc.Arbitrary<'shorter' | 'longer'>, (a, t, s, hue) => {
      expect(maxDiff(interpolateSrgb(a, a, t, s, hue), a)).toBeLessThan(1e-5);
    }), RUNS);
  });

  it('stays in gamut between the ends', async () => {
    await fc.assert(fc.property(rgb, rgb, unit, space, (a, b, t, s) => {
      const c = interpolateSrgb(a, b, t, s);
      expect(c.every((v) => v >= -1e-9 && v <= 1 + 1e-9), `${s} ${c}`).toBe(true);
    }), RUNS);
  });

  it('is linear per channel in srgb, and monotone per channel in srgb-linear', async () => {
    await fc.assert(fc.property(rgb, rgb, unit, unit, (a, b, t, u) => {
      const [lo, hi] = t <= u ? [t, u] : [u, t];
      const x = interpolateSrgb(a, b, lo, 'srgb-linear');
      const y = interpolateSrgb(a, b, hi, 'srgb-linear');
      for (let i = 0; i < 3; i++) {
        if (b[i]! >= a[i]!) expect(y[i]! - x[i]!).toBeGreaterThanOrEqual(-1e-12);
        else expect(x[i]! - y[i]!).toBeGreaterThanOrEqual(-1e-12);
        expect(Math.abs(interpolateSrgb(a, b, t, 'rgb')[i]! - (a[i]! + (b[i]! - a[i]!) * t))).toBeLessThan(1e-15);
      }
    }), RUNS);
  });
});

describe('lerpColorArray, property', () => {
  it('answers from at 0 and to at 1, and between them what interpolateSrgb does, alpha linear', async () => {
    const colors = (n: number) => fc.array(rgba, { minLength: n, maxLength: n }).map((cs) => cs.flat());
    const cs = fc.integer({ min: 1, max: 3 }).chain((n) => fc.tuple(colors(n), colors(n)));
    await fc.assert(fc.property(cs, unit, space, ([a, b], t, s) => {
      expect(maxDiff(lerpColorArray(a, b, 0, s), a)).toBeLessThanOrEqual(1e-5);
      expect(maxDiff(lerpColorArray(a, b, 1, s), b)).toBeLessThanOrEqual(1e-5);
      const mid = lerpColorArray(a, b, t, s);
      for (let k = 0; k < a.length; k += 4) {
        const [from, to] = [a, b].map((c) => c.slice(k, k + 3) as [number, number, number]);
        expect(maxDiff(mid.slice(k, k + 3), interpolateSrgb(from!, to!, t, s))).toBeLessThan(1e-12);
        expect(Math.abs(mid[k + 3]! - (a[k + 3]! + (b[k + 3]! - a[k + 3]!) * t))).toBeLessThan(1e-12);
      }
    }), RUNS);
  });
});
