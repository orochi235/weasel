import { describe, expect, it } from 'vitest';
import { composeOutline, inwardReach, outlineRegion } from './composeOutline';
import { polygonSampler } from './bases/polygonSampler';
import RoundedRect from './bases/RoundedRect';
import type { BadgeEffectSpec } from './effects';

describe('inwardReach', () => {
  const BOX = { width: 80, height: 24 };
  const HELD = { left: 8, top: 4, right: 72, bottom: 20 };
  const square = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], 80, 24);

  it('is nothing for an outline nothing moves, or moves only outward', () => {
    expect(inwardReach(square, undefined, 0, BOX, HELD)).toBe(0);
    expect(inwardReach(square, [], 3, BOX, HELD)).toBe(0);
    expect(inwardReach(square, [{ type: 'spikes' }], 0, BOX, HELD)).toBe(0);
    expect(inwardReach(square, [{ type: 'bevel' }], 0, BOX, HELD)).toBe(0);
  });

  it('is a negative bloat', () => {
    expect(inwardReach(square, undefined, -3, BOX, HELD)).toBeCloseTo(3, 6);
  });

  it('is the depth of the deepest bite, to within the sampling', () => {
    const reach = inwardReach(square, [{ type: 'bites', params: { biteRadius: 4, biteSpacing: 12 } }], 0, BOX, HELD);
    expect(reach).toBeGreaterThan(3.5);
    expect(reach).toBeLessThanOrEqual(4);
  });

  it('adds an inward effect to a negative bloat, and takes an outward bloat off it', () => {
    const bites = [{ type: 'bites' as const, params: { biteRadius: 4, biteSpacing: 12 } }];
    expect(inwardReach(square, bites, -2, BOX, HELD)).toBeGreaterThan(5.5);
    expect(inwardReach(square, bites, 4, BOX, HELD)).toBe(0);
  });

  describe('for a point moved outward across a notch narrower than it moves', () => {
    const box = { width: 100, height: 100 };
    const notched = polygonSampler([[0, 0], [49, 0], [49, 50], [51, 50], [51, 0], [100, 0], [100, 100], [0, 100]], 100, 100);

    it('counts one that lands on the content', () => {
      const beside = { left: 10, top: 10, right: 49, bottom: 90 };
      expect(inwardReach(notched, undefined, 1.5, box, beside)).toBe(0);
      expect(inwardReach(notched, undefined, 3, box, beside)).toBeCloseTo(3, 6);
    });

    it('counts none that lands inside the base and off the content', () => {
      const below = { left: 10, top: 55, right: 90, bottom: 90 };
      expect(inwardReach(notched, undefined, 3, box, below)).toBe(0);
    });
  });
});

describe('outlineRegion', () => {
  const box = { width: 80, height: 20 };
  const square = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], box.width, box.height);

  it('is the viewBox and its margin for an outline inside it', () => {
    expect(outlineRegion(square, 10)).toEqual({ x: -10, y: -10, width: 120, height: 120 });
  });

  it('reaches past an outline bloat pushes beyond the viewBox', () => {
    const bloated = composeOutline(square, undefined, 8, box, 0);
    const r = outlineRegion(bloated, 10);
    expect(r.y).toBeLessThanOrEqual(-40 - 10 + 0.5);
    expect(r.y + r.height).toBeGreaterThanOrEqual(140 + 10 - 0.5);
  });
});

describe('composeOutline', () => {
  it('keeps an effect default for a param given as undefined', () => {
    const box = { width: 80, height: 24 };
    const square = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], 80, 24);
    const outline = composeOutline(square, [{ type: 'spikes', params: { count: undefined } }], 0, box, 0);
    const p = outline.perimeterAt(5);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });

  it('draws a crawling spike at its full height wherever it falls against the samples', () => {
    const box = { width: 150, height: 75 };
    const square = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], box.width, box.height);
    const spikes = [{ type: 'spikes' as const, params: { count: 48, baseWidth: 3, length: 10, vertScale: 1 } }];
    for (let phase = 0; phase < 1; phase += 0.07) {
      const top = Math.min(...pointsOf(composeOutline(square, spikes, 0, box, phase).bodyPath).map(([, y]) => y));
      expect(top).toBeCloseTo((-10 * 100) / box.height, 2);
    }
  });
});

describe('a composed outline moved inward', () => {
  const square = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], 60, 30);
  const box = { width: 60, height: 30 };

  it('dents a square corner a bite crawls across without crossing itself', () => {
    for (let phase = 0; phase < 1; phase += 0.05) {
      const outline = composeOutline(square, [{ type: 'bites', params: { biteRadius: 3, biteSpacing: 8 } }], 0, box, phase);
      expect(crossings(pointsOf(outline.bodyPath))).toBe(0);
    }
  });

  it('shrinks a rectangle without crossing itself at the corners', () => {
    const outline = composeOutline(square, undefined, -3, box, 0);
    expect(crossings(pointsOf(outline.bodyPath))).toBe(0);
    expect(outline.perimeterAt(0)).toMatchObject({ x: expect.closeTo(5, 6), y: expect.closeTo(10, 6) });
  });

  it('stops a bite deeper than a small circle at its center', () => {
    const circle = RoundedRect.build({ erosion: 1 }, 20, 20);
    const radius = (o: { bodyPath: string }) => Math.min(...pointsOf(o.bodyPath).map(([x, y]) => Math.hypot(x - 50, y - 50) / 5));
    const shallow = composeOutline(circle, [{ type: 'bites', params: { biteRadius: 8 } }], 0, { width: 20, height: 20 }, 0);
    expect(crossings(pointsOf(shallow.bodyPath))).toBe(0);
    expect(radius(shallow)).toBeCloseTo(2, 3);
    const deep = composeOutline(circle, [{ type: 'bites', params: { biteRadius: 12 } }], 0, { width: 20, height: 20 }, 0);
    expect(crossings(pointsOf(deep.bodyPath))).toBe(0);
    expect(radius(deep)).toBeCloseTo(0, 3);
  });
});

type Pt = [number, number];

function pointsOf(d: string): Pt[] {
  return [...d.matchAll(/[ML] (\S+) (\S+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** How many times the closed polyline `poly` crosses itself. */
function crossings(poly: readonly Pt[]): number {
  let count = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b] = [poly[i], poly[(i + 1) % n]];
      const [c, d] = [poly[j], poly[(j + 1) % n]];
      const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
      if (Math.abs(den) < 1e-12) continue;
      const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
      const v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
      if (u > 1e-9 && u < 1 - 1e-9 && v > 1e-9 && v < 1 - 1e-9) count++;
    }
  }
  return count;
}

describe('curved badge effects on a long straight edge', () => {
  it('draws the peak of a puff between uniform outline stations', () => {
    const box = { width: 1770, height: 30 };
    const base = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], box.width, box.height);
    const outline = composeOutline(base, [{ type: 'puffs', params: { bumpWidth: 6 } }], 0, box, 0);
    expect(outline.bodyPath).toMatch(/-33\.333/);
  });

  it('draws the steep shoulders of a narrow scallop', () => {
    const box = { width: 580, height: 20 };
    const base = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], box.width, box.height);
    const outline = composeOutline(base, [{ type: 'scallops', params: { scallopRadius: 1, scallopSpacing: 10 } }], 0, box, 0);
    expect(outline.bodyPath).toMatch(/-2\.5(?: |L)/);
  });
});

it.each<[BadgeEffectSpec['type'], number]>([
  ['bites', 60.9 / 8],
  ['puffs', 60.9 / (600 / 33) - 0.5],
  ['scallops', 60.9 / 10],
  ['spikes', 60.9 / (600 / 44)],
])('keeps a ranged %s effect on its own side of the start', (type, phase) => {
  const box = { width: 250, height: 50 };
  const base = polygonSampler([[0, 0], [100, 0], [100, 100], [0, 100]], box.width, box.height);
  const outline = composeOutline(base, [{ type, params: { range: [0.1015, 0.4] } }], 0, box, phase);
  expect(outline.bodyPath).toMatch(/L 24\.36 0 L 24\.36 -?[1-9]/);
  expect(outline.perimeterAt(60.9 - 0.0000005).ny).toBeCloseTo(-1);
});
