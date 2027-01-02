import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import { outlineDetail, outlinePath } from '../outline';

describe('folder', () => {
  it.each([{ x: 0, y: 0, width: 10, height: 100 }, { x: 0, y: 0, width: 30, height: 200 }])(
    'keeps its tab inside a box narrower than the tab is deep, %o',
    (b) => {
      for (const p of [outlinePath('folder', b), outlineDetail('folder', b)!]) {
        const got = boundsOfPath(p);
        expect(got.x + got.width).toBeLessThanOrEqual(b.x + b.width + 1e-6);
      }
    },
  );

  it.each([[30, 80], [10, 100], [120, 80]])('gives its tab a flat top in a %ix%i box', (width, height) => {
    const path = outlinePath('folder', { x: 0, y: 0, width, height });
    if (path.kind !== 'polygon') throw new Error('expected a polygon path');
    const [x0, y0, x1, y1] = path.coords;
    expect([y0, y1]).toEqual([0, 0]);
    expect(x1! - x0!).toBeCloseTo(width * 0.4, 5);
  });
});
