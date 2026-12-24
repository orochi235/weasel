import { describe, expect, it } from 'vitest';
import { composeOutline, inwardReach, outlineRegion } from './composeOutline';
import { polygonSampler } from './bases/polygonSampler';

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
      expect(top).toBeCloseTo((-10 * 100) / box.height, 6);
    }
  });
});

type Pt = [number, number];

function pointsOf(d: string): Pt[] {
  return [...d.matchAll(/[ML] (\S+) (\S+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}
