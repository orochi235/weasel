import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { extractPolylines, type Polyline } from '@weasel-js/geom/tessellate';
import type { Stroke } from '@weasel-js/paint';
import { tessellateStroke } from './stroke';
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

describe('a closed path whose last anchor repeats its first point', () => {
  const LOOP = pathFromD('M0 0 L100 0 L100 100 L0 0 Z');
  const stroke: Stroke = { paint: { color: '#000' }, width: 10, cap: 'butt', join: 'miter', vertexWidths: [10, 10, 10, 30] };
  /** Half the mesh's width across the closing edge, `along` units down it from (100, 100). */
  const halfWidthAt = (s: Stroke, along: number): number => {
    const mesh = tessellateStroke(LOOP, s);
    const p = 100 - along / Math.SQRT2;
    let most = 0;
    for (let i = 0; i < mesh.vertices.length; i += 2) {
      const dx = mesh.vertices[i] - p, dy = mesh.vertices[i + 1] - p;
      if (Math.abs(dx + dy) < 1e-3) most = Math.max(most, Math.hypot(dx, dy));
    }
    return most;
  };
  const widthAt = (along: number) => 10 + (20 * along) / (100 * Math.SQRT2);

  it('ends the closing edge at that anchor\'s width', () => {
    const [pl] = extractPolylines(LOOP);
    populatePolylineWidths(pl, [10, 10, 10, 30], 10);
    expect(pl.points.slice(-2)).toEqual([0, 0]);
    expect(Array.from(pl.widths!)).toEqual([10, 10, 10, 30]);
    expect(pl.closed).toBe(true);
  });

  it('adds no closing sample when that anchor\'s width is the first\'s', () => {
    const [pl] = extractPolylines(LOOP);
    populatePolylineWidths(pl, [10, 20, 20, 10], 10);
    expect(pl.points).toHaveLength(6);
  });

  it('interpolates toward that width where a trim or a dash cuts the closing edge', () => {
    const along = 0.99 * (200 + 100 * Math.SQRT2) - 200;
    expect(halfWidthAt({ ...stroke, trim: { end: 0.99 } }, along)).toBeCloseTo(widthAt(along) / 2, 3);
    expect(halfWidthAt({ ...stroke, dash: [330, 20] }, 130)).toBeCloseTo(widthAt(130) / 2, 3);
  });
});
