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
