import { describe, expect, it } from 'vitest';
import { ellipsePath } from '../paths/builder';
import { pathFromD } from '../paths/pathFromD';
import { createPathSnapIndex } from './pathSnap';

describe('quadrant targets', () => {
  it('reports each compass point of a circle once, though two curves meet at it', () => {
    const circle = createPathSnapIndex([ellipsePath({ x: -10, y: -10, width: 20, height: 20 })]);
    expect(circle.targets('quadrant')).toHaveLength(4);
  });

  it('keeps both sides of an outline narrower than a millionth of a unit', () => {
    const narrow = createPathSnapIndex([{ kind: 'rect', x: 0, y: 0, width: 5e-7, height: 10 }]);
    const mid = narrow.targets('quadrant').filter((t) => t.y === 5).map((t) => t.x).sort((a, b) => a - b);
    expect(mid).toEqual([0, 5e-7]);
  });

  it('keeps all four points of a thin outline wherever it lies', () => {
    for (const x of [-50, 1e6]) {
      const thin = createPathSnapIndex([{ kind: 'rect', x, y: -0.00025, width: 100, height: 0.0005 }]);
      const at = thin.targets('quadrant').map((t) => [t.x - x, t.y]).sort(([a, b], [c, d]) => a! - c! || b! - d!);
      expect(at).toEqual([[0, 0], [50, -0.00025], [50, 0.00025], [100, 0]]);
    }
  });

  it('reports a center the outline passes through once', () => {
    const bowtie = createPathSnapIndex([pathFromD('M0 0 L20 20 L20 0 L0 20 Z')]);
    const middle = bowtie.targets('quadrant').filter((t) => Math.hypot(t.x - 10, t.y - 10) < 1e-6);
    expect(middle).toHaveLength(1);
  });

  it('finds the crossings of an outline that crosses its centerline 200,000 times without comparing each pair', () => {
    const n = 200_000;
    let d = 'M0 -1';
    for (let i = 1; i < n; i++) d += ` L${i} ${i % 2 === 0 ? -1 : 1}`;
    const zigzag = createPathSnapIndex([pathFromD(`${d} L${n - 1} -2 L0 -2 Z`)]);
    const start = performance.now();
    const across = zigzag.targets('quadrant').filter((t) => Math.abs(t.y + 0.5) < 1e-9);
    expect(across.length).toBeGreaterThanOrEqual(n - 1);
    expect(performance.now() - start).toBeLessThan(4000);
  });
});

it('offers the ends of a centerline overlap regardless of subdivision', () => {
  for (const d of [
    'M0 0 L10 0 L10 10 L4 10 L4 5 L0 5 Z',
    'M0 0 L10 0 L10 10 L4 10 L4 5 L2 5 L0 5 Z',
    'M2 5 L0 5 L0 0 L10 0 L10 10 L4 10 L4 5 Z',
    'M0 0 L10 0 L10 10 L4 10 L4 5 C3 5 1 5 0 5 Z',
  ]) {
    const points = createPathSnapIndex([pathFromD(d)]).targets('quadrant');
    expect(points.filter((p) => p.y === 5).map((p) => p.x).sort((a, b) => a - b)).toEqual([0, 4, 10]);
  }
});

it('keeps distinct crossings close in parameter on a long edge', () => {
  const index = createPathSnapIndex([pathFromD('M-1 -1.0005 L1000000 1000000 L-1000000 0 L0 -1000000 Z')]);
  expect(index.targets('quadrant').filter(({ x, y }) => Math.hypot(x, y) < 0.001)).toHaveLength(2);
});

it('keeps a centerline crossing distinct from the nearby joint of a long edge', () => {
  const index = createPathSnapIndex([pathFromD('M-1000000 -1000000 L0.0005 0 L1000000 1000000 L-1000000 1000000 Z')]);
  const nearby = index.targets('quadrant').filter(({ x, y }) => Math.hypot(x, y) < 0.001);
  expect(nearby).toHaveLength(2);
  expect(nearby.some(({ y }) => y === 0)).toBe(true);
  expect(nearby.some(({ y }) => y < -0.0004)).toBe(true);
});
