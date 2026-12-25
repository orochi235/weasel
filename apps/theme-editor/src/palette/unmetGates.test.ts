import { anchorFromHex, DEFAULT_CONSTRAINTS, generate, type Anchor, type Constraints } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { gateVerdict, infeasibility, unmetGates, type Stats } from './unmetGates';

const withC = (over: Partial<Constraints>): Constraints => ({ ...DEFAULT_CONSTRAINTS, ...over });
const STATS: Stats = {
  meanChroma: 0.15,
  chromaSpread: 0.02,
  lightnessSpread: 0.2,
  minHueGap: 30,
  hueFloorShare: 0.8,
  minContrast: 3.5,
  minDistance: 0.25,
  minSurfaceDistance: 0.3,
};
const anchor = (hue: number): Anchor => ({ name: `h${hue}`, hue, lightness: 0.7 });

describe('unmetGates', () => {
  it('names the pins, not the gates, when anchors outnumber the colors asked for', () => {
    const c = withC({ count: 5, anchors: [0, 50, 100, 150, 200, 250, 300].map(anchor) });
    const palette = generate(c);
    expect(palette.feasible).toBe(false);
    expect(unmetGates(c, palette)).toEqual(['7 colors are pinned for 5: add 2 more colors or unpin 2']);
  });

  it('calls a distance gate missed by a hair missed, as the generator does', () => {
    const c = withC({ hueFloor: 0, minContrast: 0, minSurfaceDistance: 0, minDistance: 0.22 });
    const stats = { ...STATS, minDistance: 0.217 };
    expect(gateVerdict(c, stats, 'minDistance')).toBe('bad');
    expect(unmetGates(c, { stats, swatches: [] })).toEqual(['distance between colors reaches 0.217 of 0.22']);
  });

  it('calls a hue floor missed by a hair missed, as the generator does', () => {
    const c = withC({ count: 6, hueFloor: 0.5, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 });
    expect(unmetGates(c, { stats: { ...STATS, minHueGap: 29.995 }, swatches: [] })).toEqual(['hue gap reaches 29.995° of the 30° asked for']);
  });

  it('prints every missed gate with the digits that show the miss, and no more', () => {
    const c = withC({ count: 8, hueFloor: 1, minContrast: 4, minDistance: 0.22, minSurfaceDistance: 0.22 });
    const stats = { ...STATS, minHueGap: 44.8, minContrast: 3.999, minDistance: 0.2199, minSurfaceDistance: 0.21 };
    expect(unmetGates(c, { stats, swatches: [] })).toEqual([
      'hue gap reaches 44.8° of the 45° asked for',
      'contrast reaches 3.999 of 4.0',
      'distance between colors reaches 0.2199 of 0.22',
      'distance from the surface reaches 0.210 of 0.22',
    ]);
  });

  it('blames two pins closer than the hue floor, which no free hue can fix', () => {
    const c = withC({ count: 6, hueFloor: 0.8, minContrast: 0, minDistance: 0, minSurfaceDistance: 0, anchors: [anchor(20), anchor(30)] });
    const palette = generate(c);
    expect(palette.feasible).toBe(false);
    expect(unmetGates(c, palette).at(-1)).toMatch(/^pinned h20 and h30 sit \d+° apart, so no hue gap can reach 48°$/);
  });

  it('blames no gray pins for the hue floor, since the generator measures no hue on them', () => {
    const grays = [anchorFromHex('#333333', 'g1'), anchorFromHex('#555555', 'g2')];
    const c = withC({ count: 6, hueFloor: 0.8, minContrast: 4, minDistance: 0, minSurfaceDistance: 0, anchors: grays });
    const palette = generate(c);
    expect(palette.feasible).toBe(false);
    const lines = unmetGates(c, palette);
    expect(lines.some((l) => l.startsWith('contrast reaches'))).toBe(true);
    expect(lines.some((l) => l.startsWith('pinned'))).toBe(false);
  });

  it('measures the pins as the generator left them, under their anchors\' names', () => {
    // The anchors sit 10° apart, but equalizing moved the colors the palette shows to 100° apart.
    const c = withC({ count: 4, hueFloor: 0.5, minContrast: 0, minDistance: 0, minSurfaceDistance: 0, anchors: [anchor(20), anchor(30)] });
    const swatch = (H: number, i: number) =>
      ({ name: `shown${i}`, hex: '#000000', lch: { L: 0.7, C: 0.1, H }, anchored: true, anchor: i, contrast: 1 }) as const;
    const stats = { ...STATS, minHueGap: 40 };
    expect(unmetGates(c, { stats, swatches: [swatch(20, 0), swatch(120, 1)] }).some((l) => l.startsWith('pinned'))).toBe(false);
    expect(unmetGates(c, { stats, swatches: [swatch(20, 0), swatch(40, 1)] }).at(-1)).toBe(
      'pinned h20 and h30 sit 20° apart, so no hue gap can reach 45°',
    );
  });
});

describe('infeasibility', () => {
  it('heads an over-capacity palette with the pins, naming no gate, even with the gates off', () => {
    const c = withC({ count: 5, hueFloor: 0, minContrast: 0, minDistance: 0, minSurfaceDistance: 0, anchors: [0, 60, 120, 180, 240, 300].map(anchor) });
    const palette = generate(c);
    expect(palette.feasible).toBe(false);
    expect(infeasibility(c, palette)).toEqual({
      heading: 'More colors are pinned than the count allows.',
      details: ['6 colors are pinned for 5: add 1 more color or unpin 1'],
    });
    expect(infeasibility(c, null).heading).toBe('More colors are pinned than the count allows.');
  });

  it('says only that the palette misses its gates, and which, claiming no closest attempt', () => {
    const c = withC({ hueFloor: 0, minContrast: 0, minSurfaceDistance: 0, minDistance: 0.22 });
    const report = infeasibility(c, { stats: { ...STATS, minDistance: 0.2 }, swatches: [] });
    expect(report).toEqual({ heading: 'This palette misses its gates.', details: ['distance between colors reaches 0.200 of 0.22'] });
    expect(JSON.stringify(report)).not.toMatch(/closest|no arrangement/i);
  });
});
