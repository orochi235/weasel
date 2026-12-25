import { describe, expect, it } from 'vitest';
import { srgbU8ToOklab, oklabToSrgbU8, lerpColorArray, hexToOklchDeg, oklchDegToHex, oklabToSrgbClipped, oklchToOklab, oklabToOklch, srgbFloatToOklab } from './colorSpaces';
import { mixOklab, mixRgba, mixRgbaWeighted } from './mix';

describe('srgbU8 ↔ Oklab', () => {
  it('round-trips every byte triple within ±1 per channel', () => {
    const samples: Array<[number, number, number]> = [
      [0, 0, 0], [255, 255, 255], [128, 128, 128],
      [255, 0, 0], [0, 255, 0], [0, 0, 255],
      [200, 100, 50], [17, 234, 91], [255, 254, 253],
    ];
    for (const [r, g, b] of samples) {
      const [L, A, B] = srgbU8ToOklab(r, g, b);
      const [r2, g2, b2] = oklabToSrgbU8(L, A, B);
      expect(Math.abs(r2 - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(g2 - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(b2 - b)).toBeLessThanOrEqual(1);
    }
  });
});

describe('lerpColorArray', () => {
  it('rgb midpoint between red and green is muddy gray (no rounding)', () => {
    const mid = lerpColorArray([1, 0, 0, 1], [0, 1, 0, 1], 0.5, 'rgb');
    expect(mid).toEqual([0.5, 0.5, 0, 1]);
  });

  it('oklab midpoint between red and green is NOT gray (chroma preserved)', () => {
    const mid = lerpColorArray([1, 0, 0, 1], [0, 1, 0, 1], 0.5, 'oklab');
    // Float midpoint comparable to byte > 100 → float > 100/255 ≈ 0.39.
    expect(mid[0]).toBeGreaterThan(0.39);
    expect(mid[1]).toBeGreaterThan(0.39);
    expect(mid[2]).toBeLessThan(80 / 255);
  });

  it('does not round to bytes on the way', () => {
    const from = [0.1, 0.2, 0.3, 1], to = [0.1, 0.2, 0.3 + 1e-3, 1];
    for (const space of ['oklab', 'oklch', 'hsl', 'srgb-linear'] as const) {
      expect(lerpColorArray(from, to, 0.5, space)[2], space).toBeCloseTo(0.3005, 6);
    }
  });

  it('throws on length mismatch', () => {
    expect(() => lerpColorArray([0, 0, 0, 1], [0, 0, 0, 1, 0, 0, 0, 1], 0.5)).toThrow();
  });

  it('throws on length not divisible by 4', () => {
    expect(() => lerpColorArray([0, 0, 0], [1, 1, 1], 0.5)).toThrow();
  });

  it('alpha lerps linearly even in oklab mode', () => {
    const mid = lerpColorArray([0, 0, 0, 0], [0, 0, 0, 0.8], 0.5, 'oklab');
    expect(mid[3]).toBeCloseTo(0.4, 5);
  });
});

describe('lerpColorArray oklch', () => {
  it('red → green midpoint passes through yellow (not gray)', () => {
    const mid = lerpColorArray([1, 0, 0, 1], [0, 1, 0, 1], 0.5, 'oklch');
    // Yellow-ish: R high, G high, B low. Float thresholds parallel to the
    // u8 (>150 / >120 / <80) tests, scaled to 0..1.
    expect(mid[0]).toBeGreaterThan(150 / 255);
    expect(mid[1]).toBeGreaterThan(120 / 255);
    expect(mid[2]).toBeLessThan(80 / 255);
    // Sanity: distinct from rgb midpoint [0.5, 0.5, 0, 1].
    expect(mid[0]).not.toBe(0.5);
  });

  it('red → blue takes the short arc through magenta (not green)', () => {
    const mid = lerpColorArray([1, 0, 0, 1], [0, 0, 1, 1], 0.5, 'oklch');
    // Magenta-ish: R high-ish, G low, B high-ish.
    expect(mid[0]).toBeGreaterThan(80 / 255);
    expect(mid[1]).toBeLessThan(60 / 255);
    expect(mid[2]).toBeGreaterThan(80 / 255);
  });

  it('hue interpolation goes through black-axis when chroma vanishes', () => {
    const mid = lerpColorArray([1, 1, 1, 1], [0, 0, 0, 1], 0.5, 'oklch');
    expect(Math.abs(mid[0] - mid[1])).toBeLessThanOrEqual(2 / 255);
    expect(Math.abs(mid[1] - mid[2])).toBeLessThanOrEqual(2 / 255);
  });
});

describe('mixOklab', () => {
  const hex = (h: string, a = 1): [number, number, number, number] => {
    const n = Number.parseInt(h.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
  };
  const u8 = (c: readonly number[]) => [...c.slice(0, 3).map((v) => Math.round(v * 255)), c[3]];

  // Chrome's own color-mix(in oklab, …), read back through a canvas.
  it.each([
    ['#36bff2', '#ffffff', 0.45, [178, 227, 250]],
    ['#d94a3f', '#25272c', 0.14, [61, 46, 48]],
    ['#ff0000', '#0000ff', 0.5, [140, 83, 162]],
  ] as const)('mixes %s into %s as CSS does', (a, b, p, want) => {
    const got = u8(mixOklab(hex(a), hex(b), p));
    got.slice(0, 3).forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(1));
    expect(got[3]).toBe(1);
  });

  it('takes its color from the opaque side of a transparent one, and its opacity from the mix', () => {
    const got = u8(mixOklab(hex('#2e1f7a'), [0, 0, 0, 0], 0.3));
    [46, 30, 123].forEach((v, i) => expect(Math.abs(got[i] - v)).toBeLessThanOrEqual(1));
    expect(got[3]).toBeCloseTo(0.3);
  });
});

describe('mixRgba', () => {
  it('keeps the hue of the opaque side in OKLCH too, rather than drifting toward black', () => {
    const got = mixRgba([1, 0, 0, 1], [0, 0, 0, 0], 0.5);
    [1, 0, 0].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
    expect(got[3]).toBe(0.5);
  });

  it('is the plain interpolation between two opaque colors', () => {
    const got = mixRgba([1, 1, 1, 1], [0, 0, 0, 1], 1);
    [1, 1, 1, 1].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
  });

  it('is transparent black where both sides are transparent', () => {
    expect(mixRgba([1, 0, 0, 0], [0, 0, 1, 0], 0.5)).toEqual([0, 0, 0, 0]);
  });
});

describe('mixRgbaWeighted', () => {
  it('weighs each color by its share, premultiplied', () => {
    const got = mixRgbaWeighted([
      { color: [0, 0, 1, 1], weight: 1 },
      { color: [0, 0, 0, 0], weight: 3 },
    ]);
    [0, 0, 1].forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
    expect(got[3]).toBeCloseTo(0.25);
  });
});

describe('hexToOklchDeg', () => {
  it('reads shorthand hex as the color it abbreviates', () => {
    expect(hexToOklchDeg('#fff')).toEqual(hexToOklchDeg('#ffffff'));
    expect(hexToOklchDeg('#f80')).toEqual(hexToOklchDeg('#ff8800'));
    expect(hexToOklchDeg('#f808')).toEqual(hexToOklchDeg('#ff8800'));
  });

  it('ignores the alpha byte of an eight-digit hex', () => {
    expect(hexToOklchDeg('#ff000080')).toEqual(hexToOklchDeg('#ff0000'));
  });
});

describe('oklabToSrgbClipped', () => {
  it('comes back to a color the gamut holds past a stretch it does not, as at sRGB blue', () => {
    const blue = hexToOklchDeg('#0000ff');
    expect(oklchDegToHex(blue.L, 0.32, blue.H)).toBe('#0000ff');
    // Blue's coordinates as CSS rounds them.
    expect(oklchDegToHex(0.45201, 4, 264.052)).toBe('#0000ff');
  });

  it('finds the hue’s chroma ceiling however far past it the request is', () => {
    for (const [L, h] of [[0.5, 30], [0.7, 140], [0.4, 264], [0.9, 200]] as const) {
      const chromaOf = (C: number) => {
        const [r, g, b] = oklabToSrgbClipped(...oklchToOklab(L, C, (h * Math.PI) / 180));
        return oklabToOklch(...srgbFloatToOklab(r, g, b))[1];
      };
      const ceiling = chromaOf(0.5);
      expect(chromaOf(4), `L=${L} h=${h}`).toBeCloseTo(ceiling, 3);
      expect(chromaOf(ceiling * 1.02), `L=${L} h=${h}`).toBeCloseTo(ceiling, 3);
    }
  });
});
