import { describe, it, expect, beforeEach, vi } from 'vitest';
import { hslToSrgb } from './hsl';
import { hexToRgba, normalizeHex, tryNormalizeHex, parseColor, tryParseColor, parseColorBytes, rgbaToHex, __resetParseColorCache } from './color';
import { oklchDegToHex } from './colorSpaces';
import { colorLiteralToHex } from './palette';

// Reference chroma-form HSL→RGB — the previous duplicate implementation that
// lived in `animation/colorHelpers.ts`. Kept here only to prove the shared
// `hslToSrgb` is numerically identical to the formula it replaced.
function hslToRgbChromaForm(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = l - c / 2;
  return [r + m, g + m, b + m];
}

describe('hslToSrgb', () => {
  it('matches the former chroma-form implementation across the hue wheel', () => {
    for (let h = 0; h < 360; h += 17) {
      for (const s of [0, 0.25, 0.6, 1]) {
        for (const l of [0.1, 0.35, 0.5, 0.75, 0.9]) {
          const a = hslToSrgb(h, s, l);
          const b = hslToRgbChromaForm(h, s, l);
          for (let k = 0; k < 3; k++) expect(a[k]).toBeCloseTo(b[k], 12);
        }
      }
    }
  });
});

describe('parseColorBytes', () => {
  it('returns integer 0..255 components for #ffffff', () => {
    expect(parseColorBytes('#ffffff')).toEqual([255, 255, 255, 255]);
  });

  it('returns [0,0,0,255] for #000000', () => {
    expect(parseColorBytes('#000000')).toEqual([0, 0, 0, 255]);
  });

  it('handles rgba with fractional alpha', () => {
    const [r, g, b, a] = parseColorBytes('rgba(255, 0, 0, 0.5)');
    expect(r).toBe(255);
    expect(g).toBe(0);
    expect(b).toBe(0);
    expect(a).toBeGreaterThanOrEqual(127);
    expect(a).toBeLessThanOrEqual(128);
  });
});

describe('parseColor', () => {
  it('reads CSS\'s missing component, none, as 0', () => {
    expect(parseColor('hsl(none 0% 50%)')).toEqual(parseColor('hsl(0 0% 50%)'));
    expect(parseColor('rgb(255 none 0 / none)')).toEqual([1, 0, 0, 0]);
    expect(parseColor('oklch(0.5 none none)')).toEqual(parseColor('oklch(0.5 0 0)'));
    expect(parseColor('oklab(0.5 none 0)')).toEqual(parseColor('oklab(0.5 0 0)'));
  });

  it('refuses none in the legacy comma syntax, or with a unit', () => {
    expect(() => parseColor('rgb(255, none, 0)')).toThrow();
    expect(() => parseColor('hsl(nonedeg 0% 50%)')).toThrow();
    expect(() => parseColor('rgb(none% 0 0)')).toThrow();
  });

  it('parses #rrggbb', () => {
    expect(parseColor('#ff0000')).toEqual([1, 0, 0, 1]);
    expect(parseColor('#00ff00')).toEqual([0, 1, 0, 1]);
    expect(parseColor('#0000ff')).toEqual([0, 0, 1, 1]);
  });

  it('parses #rgb', () => {
    expect(parseColor('#f00')).toEqual([1, 0, 0, 1]);
  });

  it('parses #rrggbbaa', () => {
    const c = parseColor('#ff000080');
    expect(c[0]).toBe(1);
    expect(c[1]).toBe(0);
    expect(c[2]).toBe(0);
    expect(c[3]).toBeCloseTo(0x80 / 255, 2);
  });

  it('parses rgb(r, g, b)', () => {
    const c = parseColor('rgb(255, 128, 0)');
    expect(c[0]).toBe(1);
    expect(c[1]).toBeCloseTo(0.502, 2);
    expect(c[2]).toBe(0);
    expect(c[3]).toBe(1);
  });

  it('parses rgba(r, g, b, a)', () => {
    const c = parseColor('rgba(0, 0, 0, 0.5)');
    expect(c).toEqual([0, 0, 0, 0.5]);
  });

  it('parses #rgba shorthand', () => {
    const c = parseColor('#f008');
    expect(c[0]).toBe(1);
    expect(c[1]).toBe(0);
    expect(c[2]).toBe(0);
    expect(c[3]).toBeCloseTo(0x88 / 255, 5);
  });

  it('parses rgb() with percent components', () => {
    const c = parseColor('rgb(100%, 50%, 0%)');
    expect(c[0]).toBe(1);
    expect(c[1]).toBe(0.5);
    expect(c[2]).toBe(0);
    expect(c[3]).toBe(1);
  });

  it('parses modern space-separated rgb() with slash alpha', () => {
    const c = parseColor('rgb(255 128 0 / 0.5)');
    expect(c[0]).toBe(1);
    expect(c[1]).toBeCloseTo(0.502, 2);
    expect(c[2]).toBe(0);
    expect(c[3]).toBe(0.5);
  });

  it('parses modern rgb() with percent alpha', () => {
    const c = parseColor('rgb(255 0 0 / 50%)');
    expect(c[3]).toBe(0.5);
  });

  it('parses hsl(h, s%, l%)', () => {
    const c = parseColor('hsl(0, 100%, 50%)');
    expect(c[0]).toBe(1);
    expect(c[1]).toBe(0);
    expect(c[2]).toBe(0);
    expect(c[3]).toBe(1);
  });

  it('parses hsl with hue units', () => {
    const fromDeg = parseColor('hsl(120deg, 100%, 50%)');
    const fromTurn = parseColor('hsl(0.3333turn, 100%, 50%)');
    const fromRad = parseColor(`hsl(${(120 * Math.PI) / 180}rad, 100%, 50%)`);
    const fromGrad = parseColor('hsl(133.333grad, 100%, 50%)');
    for (const c of [fromDeg, fromTurn, fromRad, fromGrad]) {
      expect(c[0]).toBeCloseTo(0, 2);
      expect(c[1]).toBeCloseTo(1, 2);
      expect(c[2]).toBeCloseTo(0, 2);
    }
  });

  it('parses hsla()', () => {
    const c = parseColor('hsla(240, 100%, 50%, 0.25)');
    expect(c[0]).toBe(0);
    expect(c[1]).toBe(0);
    expect(c[2]).toBe(1);
    expect(c[3]).toBe(0.25);
  });

  it('parses modern hsl() space-separated with slash alpha', () => {
    const c = parseColor('hsl(120 100% 50% / 0.5)');
    expect(c[0]).toBeCloseTo(0, 5);
    expect(c[1]).toBeCloseTo(1, 5);
    expect(c[2]).toBeCloseTo(0, 5);
    expect(c[3]).toBe(0.5);
  });

  it('reads a unitless hsl() saturation and lightness on the percent scale, as CSS Color 4 does', () => {
    expect(parseColor('hsl(120 50 50)')).toEqual(parseColor('hsl(120 50% 50%)'));
    expect(parseColor('hsl(0 100 50)')).toEqual([1, 0, 0, 1]);
  });

  it('parses named colors', () => {
    expect(parseColor('red')).toEqual([1, 0, 0, 1]);
    expect(parseColor('lemonchiffon')).toEqual([1, 250 / 255, 205 / 255, 1]);
    expect(parseColor('REBECCAPURPLE')).toEqual([0x66 / 255, 0x33 / 255, 0x99 / 255, 1]);
  });

  it('parses transparent as fully transparent black', () => {
    expect(parseColor('transparent')).toEqual([0, 0, 0, 0]);
  });

  it('throws on unrecognized input', () => {
    expect(() => parseColor('not-a-color')).toThrow();
    expect(() => parseColor('lab(50 20 30)')).toThrow();
    expect(() => parseColor('constructor')).toThrow();
    expect(() => parseColor('toString')).toThrow();
  });

  it('throws on an empty or non-decimal channel rather than reading it as 0 or opaque', () => {
    for (const bad of [
      'rgb(255, 0, 0,)', 'rgb(, 0, 0)', 'rgb(%, 0, 0)', 'rgb(0x10, 0, 0)',
      'rgb(255 0 0 / foo)', 'rgba(255, 0, 0, x)', 'hsl(deg, 50%, 50%)', 'oklab(0.5 0x1 0)',
    ]) {
      expect(() => parseColor(bad), bad).toThrow();
    }
    expect(parseColor('rgb(+.5e2 1e1% 0 / 5e-1)')).toEqual([50 / 255, 0.1, 0, 0.5]);
  });

  it('holds the legacy comma syntax to its own units', () => {
    for (const s of ['rgb(100%, 0, 0)', 'rgba(1, 2%, 3, 0.5)', 'hsl(0, 100, 50)', 'hsla(0, 100%, 50, 1)']) {
      expect(() => parseColor(s), s).toThrow();
    }
    expect(parseColor('rgb(100%, 0%, 0%, 0.5)')).toEqual([1, 0, 0, 0.5]);
    expect(parseColor('rgba(255, 0, 0, 50%)')).toEqual([1, 0, 0, 0.5]);
    expect(parseColor('rgb(100% 0 0)')).toEqual([1, 0, 0, 1]);
  });

  it('reads a number as CSS does: a decimal point needs a digit after it', () => {
    for (const s of ['rgb(255. 0 0)', 'rgb(50.% 0% 0%)', 'hsl(120.deg 50% 50%)', 'rgb(1.e2 0 0)', 'rgb(0 0 0 / 1.)']) {
      expect(() => parseColor(s), s).toThrow();
    }
    expect(parseColor('rgb(.5 +.5e2 0)')[1]).toBeCloseTo(50 / 255);
  });

  it('caches results: identical input returns identical reference', () => {
    const a = parseColor('#abcdef');
    const b = parseColor('#abcdef');
    expect(a).toBe(b);
  });
});

describe('parseColor: color() and the OK spaces', () => {
  const close = (got: readonly number[], want: readonly number[]) => {
    for (let k = 0; k < 4; k++) expect(got[k]).toBeCloseTo(want[k] as number, 3);
  };

  it('reads color(srgb …), the form a browser computes color-mix() to', () => {
    close(parseColor('color(srgb 0.901961 0.905882 0.913725 / 0.7)'), [0.901961, 0.905882, 0.913725, 0.7]);
    close(parseColor('color(srgb 100% 0% 50%)'), [1, 0, 0.5, 1]);
  });

  it('reads color(srgb-linear …) through the sRGB transfer', () => {
    close(parseColor('color(srgb-linear 0.214041 0 1)'), [0.5, 0, 1, 1]);
  });

  it('reads oklab() and oklch()', () => {
    close(parseColor('oklab(1 0 0)'), [1, 1, 1, 1]);
    close(parseColor('oklch(0 0 0 / 50%)'), [0, 0, 0, 0.5]);
    close(parseColor('oklch(62.796% 0.25768 29.2339deg)'), [1, 0, 0, 1]);
  });

  it('maps an out-of-gamut oklch() into sRGB as oklchDegToHex and colorLiteralToHex do', () => {
    for (const [L, C, h] of [[0.7, 0.4, 30], [0.5, 0.3, 250], [0.9, 0.3, 140]] as const) {
      const hex = oklchDegToHex(L, C, h);
      expect(rgbaToHex(parseColor(`oklch(${L} ${C} ${h})`))).toBe(hex);
      expect(colorLiteralToHex({ space: 'oklch', coords: [L, C, h] })).toBe(hex);
    }
  });

  it('keeps a color a hair past the gamut edge, as CSS rounds pure red', () => {
    expect(rgbaToHex(parseColor('oklch(62.796% 0.25768 29.2339deg)'))).toBe('#ff0000');
    expect(oklchDegToHex(0.62796, 0.25768, 29.2339)).toBe('#ff0000');
  });

  it('reads a negative oklch() chroma as no chroma, as CSS clamps it', () => {
    close(parseColor('oklch(0.6 -0.1 30)'), parseColor('oklch(0.6 0 30)'));
  });

  it('converts equivalent Display P3 and Lab colors and keeps their alpha', () => {
    const p3 = parseColor('color(display-p3 0.445 0.529 0.891 / 40%)');
    const lab = parseColor('lab(57.9% 11.4 -53.7 / 0.4)');
    p3.forEach((channel, i) => expect(channel).toBeCloseTo(lab[i]!, 2));
    expect(p3[3]).toBe(0.4);
  });

  it.each(['display-p3-linear', 'a98-rgb', 'prophoto-rgb', 'rec2020'])('preserves the white point of %s', (space) => {
    close(parseColor(`color(${space} 1 1 1)`), [1, 1, 1, 1]);
  });

  it('maps neutral LCH, XYZ, and HWB colors and rejects unknown spaces', () => {
    close(parseColor('lch(50% 0 30)'), parseColor('lab(50% 0 0)'));
    close(parseColor('color(xyz-d65 0.950455927 1 1.08905775)'), [1, 1, 1, 1]);
    close(parseColor('hwb(120deg 10% 20%)'), [0.1, 0.8, 0.1, 1]);
    expect(() => parseColor('color(unrecognized 1 0 0)')).toThrow();
  });
});

describe('normalizeHex', () => {
  it('expands #rgb to #rrggbb', () => {
    expect(normalizeHex('#f0a')).toBe('#ff00aa');
  });

  it('lowercases #RRGGBB', () => {
    expect(normalizeHex('#FF00AA')).toBe('#ff00aa');
  });

  it('accepts a missing leading #', () => {
    expect(normalizeHex('ff00aa')).toBe('#ff00aa');
    expect(normalizeHex('f0a')).toBe('#ff00aa');
  });

  it('preserves alpha for #rrggbbaa', () => {
    expect(normalizeHex('#ff00aa80')).toBe('#ff00aa80');
  });

  it('throws on invalid input', () => {
    expect(() => normalizeHex('#xyz')).toThrow();
    expect(() => normalizeHex('#ff000')).toThrow();
  });

  it("drops a named alpha for 'rgb'", () => {
    expect(normalizeHex('#ff00aa80', 'rgb')).toBe('#ff00aa');
    expect(normalizeHex('#f0a8', 'rgb')).toBe('#ff00aa');
  });

  it("writes alpha for 'rgba', ff when none was named", () => {
    expect(normalizeHex('#F0A', 'rgba')).toBe('#ff00aaff');
    expect(normalizeHex('ff00aa', 'rgba')).toBe('#ff00aaff');
    expect(normalizeHex('#f0a8', 'rgba')).toBe('#ff00aa88');
  });
});

describe('tryNormalizeHex', () => {
  it('returns undefined where normalizeHex throws', () => {
    expect(tryNormalizeHex('#xyz')).toBeNull();
    expect(tryNormalizeHex('red', 'rgba')).toBeNull();
    expect(tryNormalizeHex(' #ABC ', 'rgb')).toBe('#aabbcc');
  });
});

describe('hexToRgba', () => {
  it('parses #rrggbb to 0..1 floats', () => {
    expect(hexToRgba('#ff0000')).toEqual([1, 0, 0, 1]);
  });

  it('accepts missing # and shorthand', () => {
    expect(hexToRgba('f00')).toEqual([1, 0, 0, 1]);
  });

  it('parses alpha from #rrggbbaa', () => {
    const [, , , a] = hexToRgba('#ff000080');
    expect(a).toBeCloseTo(0x80 / 255, 5);
  });
});

describe('rgbaToHex', () => {
  it('emits #rrggbb when alpha is 1', () => {
    expect(rgbaToHex([1, 0, 0, 1])).toBe('#ff0000');
  });

  it('emits #rrggbb when alpha is omitted', () => {
    expect(rgbaToHex([0, 1, 0])).toBe('#00ff00');
  });

  it('emits #rrggbbaa when alpha < 1', () => {
    expect(rgbaToHex([1, 0, 0, 0x80 / 255])).toBe('#ff000080');
  });

  it('clamps out-of-range components', () => {
    expect(rgbaToHex([-0.5, 1.5, 0.5, 1])).toBe('#00ff80');
  });

  it('round-trips with hexToRgba', () => {
    expect(rgbaToHex(hexToRgba('#1a2b3c'))).toBe('#1a2b3c');
    expect(rgbaToHex(hexToRgba('#1a2b3c80'))).toBe('#1a2b3c80');
  });
});

describe('parseColor cache', () => {
  beforeEach(() => __resetParseColorCache());

  it('returns the same array reference for repeated calls (memoization)', () => {
    const a = parseColor('#00ff00');
    const b = parseColor('#00ff00');
    expect(a).toBe(b);
  });

  it('different inputs return different references', () => {
    const a = parseColor('#ff0000');
    const b = parseColor('#00ff00');
    expect(a).not.toBe(b);
  });

  it('clears the cache when it exceeds the cap', () => {
    const before = parseColor('#00ff00');
    for (let i = 0; i < 1024; i++) {
      parseColor(`#${i.toString(16).padStart(6, '0')}`);
    }
    const after = parseColor('#00ff00');
    expect(after).not.toBe(before);
    expect([...after]).toEqual([...before]);
  });
});

describe('tryParseColor', () => {
  it("reads what parseColor reads, and is null where parseColor throws", () => {
    expect(tryParseColor('#ff000080')).toEqual(parseColor('#ff000080'));
    expect(tryParseColor('not a color')).toBeNull();
    expect(tryParseColor('currentColor')).toBeNull();
  });
});

describe('parseColor oklab()/oklch() percent components', () => {
  it('reads a, b and C percents on the 0.4 scale CSS gives them', () => {
    const pairs = [['oklch(70% 25% 120)', 'oklch(0.7 0.1 120)'], ['oklab(50% 20% -10%)', 'oklab(0.5 0.08 -0.04)']];
    for (const [percent, number] of pairs) {
      parseColor(percent).forEach((c, i) => expect(c, percent).toBeCloseTo(parseColor(number)[i]!, 12));
    }
  });
});

describe('tryParseColor on an unreadable color', () => {
  beforeEach(() => __resetParseColorCache());

  it('parses it once and answers later calls from the cache', () => {
    const value = 'var(--accent-cache-probe)';
    expect(tryParseColor(value)).toBeNull();
    const spy = vi.spyOn(String.prototype, 'trim');
    expect(tryParseColor(value)).toBeNull();
    expect(() => parseColor(value)).toThrow(/unrecognized color/);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

it('parses literal colors with CSS comments and identifier escapes', () => {
  expect(parseColor('rgb(255 /* / , ; ) */ 0 0)')).toEqual(parseColor('red'));
  expect(parseColor(String.raw`r\65 d`)).toEqual(parseColor('red'));
});
