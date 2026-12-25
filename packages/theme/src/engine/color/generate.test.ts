import { describe, expect, it } from 'vitest';
import { DEFAULT_CONSTRAINTS, generate, type Anchor, type Constraints } from './generate';
import { contrast, deltaE, hueGap } from './oklch';
import { anchorFromHex, floorDegrees, toHexPreview } from './generate';
import { gateShortfall } from './hueSearch';
import { place } from './placement';

/** `crayonAnchor('yellow')` from the theme editor, as of 2026-09-13. */
const YELLOW_ANCHOR: Anchor = { name: 'yellow', hue: 110, lightness: 0.9 };

const withC = (over: Partial<Constraints>): Constraints => ({ ...DEFAULT_CONSTRAINTS, ...over });

describe('generate', () => {
  it('returns the requested number of swatches', () => {
    for (const count of [5, 8, 10, 12]) {
      expect(generate(withC({ count })).swatches).toHaveLength(count);
    }
  });

  it('honors the hue-gap floor', () => {
    // Contrast off, so this isolates the one gate under test.
    const { swatches, feasible } = generate(withC({ count: 8, hueFloor: (40 * 8) / 360, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 }));
    expect(feasible).toBe(true);
    for (let i = 0; i < swatches.length; i += 1) {
      for (let j = i + 1; j < swatches.length; j += 1) {
        expect(hueGap(swatches[i].lch.H, swatches[j].lch.H)).toBeGreaterThanOrEqual(39.99);
      }
    }
  });

  it('honors the contrast floor against the surface', () => {
    const { swatches, feasible } = generate(withC({ count: 8, hueFloor: 0, minContrast: 4.5, minDistance: 0, minSurfaceDistance: 0 }));
    expect(feasible).toBe(true);
    for (const s of swatches) expect(contrast(s.hex, '#181a1e')).toBeGreaterThanOrEqual(4.5);
  });

  it('meets both gates together at the settings this palette work landed on', () => {
    const { swatches, feasible, stats } = generate(DEFAULT_CONSTRAINTS);
    expect(feasible).toBe(true);
    expect(stats.minHueGap).toBeGreaterThanOrEqual(floorDegrees(DEFAULT_CONSTRAINTS) - 0.01);
    expect(stats.minContrast).toBeGreaterThanOrEqual(DEFAULT_CONSTRAINTS.minContrast);
    expect(swatches).toHaveLength(10);
  });

  it('reports infeasible rather than throwing when the gates cannot be met', () => {
    // 12 hues cannot all sit 40 degrees apart: 12 * 40 exceeds the circle.
    expect(generate(withC({ count: 12, hueFloor: (40 * 12) / 360, minDistance: 0, minSurfaceDistance: 0 })).feasible).toBe(false);
  });

  it('places an anchored hue at the lightness it was pinned to', () => {
    const { swatches } = generate(withC({ count: 10, anchors: [YELLOW_ANCHOR] }));
    const yellow = swatches.find((s) => s.anchored);
    expect(yellow).toBeDefined();
    expect(yellow!.lch.L).toBeCloseTo(YELLOW_ANCHOR.lightness, 2);
    expect(hueGap(yellow!.lch.H, YELLOW_ANCHOR.hue)).toBeLessThan(2);
  });

  it('keeps an anchor that the unanchored law would have excluded', () => {
    // Without the anchor the lightness law never reaches the L where hue 110
    // still reads as yellow, so nothing lands above 0.86 at that hue.
    const free = generate(withC({ count: 10 }));
    const nearYellow = free.swatches.filter((s) => hueGap(s.lch.H, 110) < 12);
    expect(nearYellow.every((s) => s.lch.L < 0.86)).toBe(true);

    const pinned = generate(withC({ count: 10, anchors: [YELLOW_ANCHOR] }));
    expect(pinned.swatches.some((s) => hueGap(s.lch.H, 110) < 12 && s.lch.L > 0.86)).toBe(true);
  });

  it('holds no hue away from a gray anchor, whose hue is noise', () => {
    // A gray's OKLCH hue comes out near 90, right beside this yellow anchor.
    const anchors: Anchor[] = [
      { name: 'other', hue: 200, lightness: 0.6, chroma: 0 },
      { name: 'yellow', hue: 90, lightness: 0.9 },
    ];
    const { feasible, stats } = generate(withC({ count: 8, anchors }));
    expect(feasible).toBe(true);
    expect(stats.minHueGap).toBeGreaterThanOrEqual(floorDegrees(withC({ count: 8 })));
  });

  it('keeps the first count anchors, infeasibly, when given more', () => {
    const anchors: Anchor[] = [10, 80, 150, 220, 290].map((hue, i) => ({ name: `a${i}`, hue, lightness: 0.7 }));
    const { swatches, feasible } = generate(withC({ count: 3, anchors, order: 'hue' }));
    expect(swatches.map((s) => s.name)).toEqual(['a0', 'a1', 'a2']);
    expect(feasible).toBe(false);
  });

  it('never raises an anchor\'s chroma when equalizing', () => {
    const tan: Anchor = { name: 'tan', hue: 70, lightness: 0.7, chroma: 0.05 };
    const { swatches } = generate(withC({ count: 5, equalize: 1, anchors: [tan] }));
    const anchored = swatches.find((s) => s.anchored);
    expect(anchored?.lch.C).toBeLessThanOrEqual(0.05 + 1e-3);
  });

  it('reports a palette that equalizing pushed below the contrast floor as infeasible', () => {
    const at = (equalize: number) => generate(withC({ count: 7, minContrast: 4.52, lightnessPull: 0, equalize }));
    expect(at(0).feasible).toBe(true);
    const { feasible, stats } = at(1);
    expect(stats.minContrast).toBeLessThan(4.52);
    expect(feasible).toBe(false);
  });

  it('narrows the chroma spread as equalize rises', () => {
    const at = (equalize: number) => generate(withC({ equalize })).stats.chromaSpread;
    expect(at(0.5)).toBeLessThan(at(0));
    expect(at(1)).toBeLessThan(at(0.5));
  });

  it('orders farthest-first so a prefix stays separated', () => {
    const { swatches } = generate(withC({ count: 10, order: 'farthest' }));
    const gapAcross = (n: number) => {
      let min = 360;
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          min = Math.min(min, hueGap(swatches[i].lch.H, swatches[j].lch.H));
        }
      }
      return min;
    };
    expect(gapAcross(3)).toBeGreaterThan(gapAcross(10));
    expect(gapAcross(3)).toBeGreaterThan(60);
  });

  it('names a generated swatch apart from every anchor, even one named for another hue', () => {
    const anchors: Anchor[] = [
      { name: 'teal', hue: 30, lightness: 0.6 },
      { name: 'blue', hue: 60, lightness: 0.7 },
      { name: 'blue', hue: 90, lightness: 0.8 },
    ];
    const names = generate(withC({ count: 14, hueFloor: 0, anchors })).swatches.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(['teal', 'blue', 'blue-2']));
  });

  it('gives every swatch a distinct name', () => {
    const names = generate(withC({ count: 12, hueFloor: (28 * 12) / 360 })).swatches.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('feasibility reporting', () => {
  it('cannot report feasible when the gate is geometrically impossible', () => {
    // 16 hues at a 32 degree floor needs 512 degrees of circle.
    const p = generate(withC({ count: 16, hueFloor: (32 * 16) / 360, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 }));
    expect(p.feasible).toBe(false);
  });

  it('reports the realized gap, not the requested one', () => {
    const p = generate(withC({ count: 16, hueFloor: (32 * 16) / 360, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 }));
    expect(p.feasible).toBe(false);
    expect(p.stats.minHueGap).toBeLessThanOrEqual(360 / 16);
  });

  it('falls short of the gates by no more than an even ring when two anchors crowd each other', () => {
    const c = withC({
      count: 3,
      hueFloor: 0.9,
      minContrast: 0,
      minDistance: 0,
      minSurfaceDistance: 0,
      anchors: [
        { name: 'red', hue: 30, lightness: 0.6 },
        { name: 'orange', hue: 40, lightness: 0.7 },
      ],
    });
    const p = generate(c);
    expect(p.feasible).toBe(false);
    const ring = [...c.anchors.map(toHexPreview), place(0, c)];
    expect(gateShortfall(p.swatches.map((s) => s.hex), c)).toBeLessThanOrEqual(gateShortfall(ring, c));
    // The free swatch keeps clear of the anchors, where the ring's starts at 0 degrees, beside them.
    const free = p.swatches.find((s) => !s.anchored)!;
    expect(Math.min(hueGap(free.lch.H, 30), hueGap(free.lch.H, 40))).toBeGreaterThan(100);
  });

  it('stays feasible with two anchors at a gap the set can hold', () => {
    const p = generate(
      withC({
        count: 8,
        hueFloor: (30 * 8) / 360,
        minContrast: 0,
        minDistance: 0,
        minSurfaceDistance: 0,
        anchors: [
          { name: 'yellow', hue: 110, lightness: 0.88 },
          { name: 'violet', hue: 292, lightness: 0.53 },
        ],
      }),
    );
    expect(p.feasible).toBe(true);
    expect(p.stats.minHueGap).toBeGreaterThanOrEqual(29.99);
  });
});

describe('perceptual gates', () => {
  it('holds a distance floor between every pair', () => {
    const p = generate(withC({ count: 8, minDistance: 0.3, hueFloor: 0, minContrast: 0, minSurfaceDistance: 0 }));
    expect(p.feasible).toBe(true);
    expect(p.stats.minDistance).toBeGreaterThanOrEqual(0.3 - 0.005);
  });

  it('holds a distance floor from the surface', () => {
    const p = generate(withC({ count: 8, minSurfaceDistance: 0.45, hueFloor: 0, minContrast: 0, minDistance: 0 }));
    expect(p.feasible).toBe(true);
    expect(p.stats.minSurfaceDistance).toBeGreaterThanOrEqual(0.45 - 0.005);
  });

  it('admits a vivid yellow on paper that WCAG contrast would reject', () => {
    const paper = '#f5f5f6';
    const onPaper = (over: Partial<Constraints>) =>
      generate(withC({ count: 2, surface: paper, hueFloor: 0, minDistance: 0, minContrast: 0, minSurfaceDistance: 0, anchors: [YELLOW_ANCHOR], ...over }));

    const byDistance = onPaper({ minSurfaceDistance: deltaE('#c1c1c1', paper) });
    expect(byDistance.feasible).toBe(true);
    const yellow = byDistance.swatches.find((s) => s.anchored)!;
    expect(contrast(yellow.hex, paper)).toBeLessThan(1.6);

    expect(onPaper({ minContrast: 1.6 }).feasible).toBe(false);
  });

  it('measures the gates against a palette that is all anchors', () => {
    const pinned = (over: Partial<Constraints>) =>
      generate(withC({ count: 2, hueFloor: 0, minDistance: 0, minContrast: 0, minSurfaceDistance: 0, ...over }));
    const apart = [YELLOW_ANCHOR, { name: 'violet', hue: 292, lightness: 0.53 }];
    const crowded = [YELLOW_ANCHOR, { name: 'lime', hue: YELLOW_ANCHOR.hue + 5, lightness: YELLOW_ANCHOR.lightness }];

    expect(pinned({ anchors: apart, hueFloor: 0.5 }).feasible).toBe(true);
    expect(pinned({ anchors: crowded, hueFloor: 0.5 }).feasible).toBe(false);
    expect(pinned({ anchors: crowded, minDistance: 0.2 }).feasible).toBe(false);
    expect(pinned({ anchors: apart, surface: '#f5f5f6', minContrast: 1.6 }).feasible).toBe(false);
  });

  it('scales the hue floor with the set size', () => {
    const eight = generate(withC({ count: 8, hueFloor: 0.9, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 }));
    const sixteen = generate(withC({ count: 16, hueFloor: 0.9, minContrast: 0, minDistance: 0, minSurfaceDistance: 0 }));
    // Same share, both feasible, and the realized degrees halve with the count.
    expect(eight.feasible).toBe(true);
    expect(sixteen.feasible).toBe(true);
    expect(sixteen.stats.minHueGap).toBeLessThan(eight.stats.minHueGap);
    expect(sixteen.stats.hueFloorShare).toBeGreaterThanOrEqual(0.9 - 0.02);
  });
});

describe('an empty palette', () => {
  it('reports finite stats', () => {
    const { swatches, stats } = generate({ ...DEFAULT_CONSTRAINTS, count: 0 });
    expect(swatches).toEqual([]);
    for (const v of Object.values(stats)) expect(Number.isFinite(v)).toBe(true);
    expect(stats).toMatchObject({ chromaSpread: 0, lightnessSpread: 0, minContrast: 21, minSurfaceDistance: 1 });
  });
});

describe('anchorFromHex', () => {
  it('makes an anchor that contributes the hex it was taken from', () => {
    for (const hex of ['#f68001', '#06c98b', '#2380ff', '#a75937', '#6d8356', '#fd06ff']) {
      expect(toHexPreview(anchorFromHex(hex))).toBe(hex);
    }
  });
});
