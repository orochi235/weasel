import { describe, it, expect } from 'vitest';
import { nurbs } from './nurbs';
import type { SharedAnchor } from './types';
import { DEFAULT_FLATTEN_TOLERANCE } from '../flatten';
import { pointSegmentDistance } from '../points2';

describe('nurbs', () => {
  it('evaluates four unit-weight anchors as the cubic Bezier they control', () => {
    const anchors: SharedAnchor[] = [
      { x: 0, y: 0 }, { x: 40, y: 80 }, { x: 100, y: 0 }, { x: 150, y: 20 },
    ];
    // Bernstein weights at t = 0.25 are (27, 27, 9, 1) / 64.
    const p = nurbs.evaluate(anchors, 0.25);
    expect(p.x).toBeCloseTo(33.28125);
    expect(p.y).toBeCloseTo(34.0625);
    expect(nurbs.evaluate(anchors, 0)).toEqual({ x: 0, y: 0 });
    expect(nurbs.evaluate(anchors, 1)).toEqual({ x: 150, y: 20 });
  });

  it('discriminators emits one weight slider per anchor', () => {
    const anchors: SharedAnchor[] = [
      { x: 0, y: 0 }, { x: 50, y: 50 }, { x: 100, y: 0 }, { x: 150, y: 50 },
    ];
    const d = nurbs.discriminators(anchors);
    const sliders = d.filter((x) => x.kind === 'slider' && x.field === 'weight');
    expect(sliders.length).toBe(4);
  });
});

it('samples a local bend between the old global sample positions', () => {
  const anchors = Array.from({ length: 259 }, (_, i) => ({ x: 10 * i, y: i === 7 ? 100 : 0 }));
  const path = nurbs.toPath(anchors);
  expect(path.coords.some((value, i) => i % 2 === 1 && value > 10)).toBe(true);
});

describe('the path of a NURBS curve', () => {
  const weighted = (weights: number[], pts: number[][]): SharedAnchor[] => pts.map(([x, y], i) => ({ x, y, weight: weights[i % weights.length] }));
  const zigzag = [[0, 0], [0, 300], [300, 0], [300, 300]];
  const many = Array.from({ length: 23 }, (_, i) => [i * 120, i % 2 ? 300 : 0]);
  const cases: [string, SharedAnchor[]][] = [
    ['a light first weight', weighted([0.001, 1, 1, 1], zigzag)],
    ['a light last weight', weighted([1, 1, 1, 0.001], zigzag)],
    ['light and heavy weights in turn over many anchors', weighted([8, 0.001, 0.001, 1, 0.001], many)],
    ['three anchors', weighted([0.001, 1, 1], zigzag.slice(0, 3))],
  ];
  for (const [name, anchors] of cases) {
    it(`stays within the flattening tolerance with ${name}`, () => {
      const { coords } = nurbs.toPath(anchors) as { coords: Float32Array };
      let worst = 0;
      let k = 0;
      const away = (p: { x: number; y: number }, i: number) =>
        pointSegmentDistance(p.x, p.y, coords[i], coords[i + 1], coords[i + 2], coords[i + 3]);
      for (let s = 0; s <= 20000; s++) {
        const p = nurbs.evaluate(anchors, s / 20000);
        let best = away(p, k);
        for (let i = k + 2; i + 3 < coords.length && i < k + 40; i += 2) {
          const d = away(p, i);
          if (d < best) { best = d; k = i; }
        }
        worst = Math.max(worst, best);
      }
      expect(worst).toBeLessThanOrEqual(DEFAULT_FLATTEN_TOLERANCE + 1e-3);
      expect(coords.length).toBeLessThan(2000);
    });
  }
});
