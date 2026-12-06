import { describe, expect, it } from 'vitest';
import type { Polyline } from '@weasel-js/geom/tessellate';
import { populatePolylineWidths } from './vertexWidths';

const line = (): Polyline => ({
  points: [0, 0, 100, 0], closed: false,
  anchorA: Uint32Array.from([0, 1]), anchorB: Uint32Array.from([0, 1]), anchorT: new Float32Array(2),
});

describe('populatePolylineWidths', () => {
  it('drops the sideways offset when the widths it is repopulated with are symmetric', () => {
    const pl = line();
    populatePolylineWidths(pl, [{ left: 1, right: 5 }, { left: 1, right: 5 }], 1);
    expect(pl.offsets).toBeDefined();
    populatePolylineWidths(pl, [6, 6], 1);
    expect([...pl.widths!]).toEqual([6, 6]);
    expect(pl.offsets).toBeUndefined();
  });
});
