import { describe, expect, it } from 'vitest';
import { chromaAt, type ChromaCurve } from './chromaCurve';
import { hexToOklchDeg, oklchDegToHex } from './colorSpaces';
import { colorRamp, colorRampCss, rampColor } from './ramp';

describe('colorRamp', () => {
  it('defaults to OKLCH, matching oklchDegToHex at the lerped L/C/H', () => {
    const from = oklchDegToHex(0.3, 0.1, 250);
    const to = oklchDegToHex(0.9, 0.1, 250);
    const a = hexToOklchDeg(from);
    const b = hexToOklchDeg(to);
    const mid = oklchDegToHex((a.L + b.L) / 2, (a.C + b.C) / 2, (a.H + b.H) / 2);
    expect(rampColor(from, to, 0.5)).toBe(mid);
    expect(rampColor(from, to, 0.5, { space: 'oklch' })).toBe(mid);
  });

  it('keeps both endpoints exact in every space', () => {
    for (const space of ['oklch', 'oklab', 'hsl', 'srgb', 'srgb-linear'] as const) {
      const r = colorRamp('#1d3b8a', '#f6e7a1', 5, { space });
      expect(r).toHaveLength(5);
      expect(r[0]).toBe('#1d3b8a');
      expect(r[4]).toBe('#f6e7a1');
    }
  });

  it('ends a ramp of a fractional step count on its last color, taking the whole steps', () => {
    const r = colorRamp('#000000', '#ffffff', 3.5, { space: 'srgb' });
    expect(r).toHaveLength(3);
    expect(r[2]).toBe('#ffffff');
  });

  it.each([
    ['srgb',        '#800080'],
    ['srgb-linear', '#bc00bc'],
    ['hsl',         '#ff00ff'],
    ['oklab',       '#8c53a2'],
  ] as const)('%s: #ff0000 → #0000ff midpoint is %s', (space, mid) => {
    expect(colorRamp('#ff0000', '#0000ff', 3, { space })[1]).toBe(mid);
  });

  it('a one-step ramp is its start, a zero-step ramp is empty', () => {
    expect(colorRamp('#ff0000', '#0000ff', 1)).toEqual(['#ff0000']);
    expect(colorRamp('#ff0000', '#0000ff', 0)).toEqual([]);
  });

  describe('chroma curve', () => {
    const curve: ChromaCurve = { lRange: [0.2, 0.95], midL: 0.6, cBot: 0.03, cPeak: 0.15, cTop: 0.03 };

    it('replaces each sample\'s chroma with the curve at its lightness, in any space', () => {
      for (const space of ['oklch', 'srgb'] as const) {
        const hex = rampColor('#20304a', '#e8eef8', 0.5, { space, chroma: curve });
        const s = hexToOklchDeg(hex);
        expect(s.C).toBeCloseTo(chromaAt(s.L, curve), 2);
      }
    });

    it('lends a gray ramp the curve chroma', () => {
      const hex = rampColor('#303030', '#d0d0d0', 0.5, { chroma: curve });
      expect(hexToOklchDeg(hex).C).toBeGreaterThan(0.1);
    });
  });
});

describe('colorRampCss', () => {
  it('blends in OKLCH unless told otherwise, passing colors through as written', () => {
    expect(colorRampCss({ colors: ['var(--low)', '#fff'] })).toBe('linear-gradient(in oklch to right, var(--low), #fff)');
    expect(colorRampCss({ colors: ['#000', '#fff'], space: 'srgb', hue: 'longer' }, 'top')).toBe('linear-gradient(in srgb to top, #000, #fff)');
    expect(colorRampCss({ colors: ['#f00', '#00f'], space: 'hsl', hue: 'longer' })).toBe('linear-gradient(in hsl longer hue to right, #f00, #00f)');
  });

  it('fills with a lone color, and has no form for none', () => {
    expect(colorRampCss({ colors: ['red'] })).toBe('linear-gradient(in oklch to right, red, red)');
    expect(colorRampCss({ colors: ['red'], space: 'hsl', hue: 'longer' })).toBe('linear-gradient(in hsl to right, red, red)');
    expect(colorRampCss({ colors: [] })).toBeUndefined();
  });
});
