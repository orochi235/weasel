import { describe, expect, it } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import { bevelBands } from './bevelBands';

type Pt = [number, number];

function pointsOf(d: string): Pt[] {
  return [...d.matchAll(/[ML] (\S+) (\S+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** The nonzero winding of `poly` round `p`, as SVG fills a path by default. */
function winding(poly: readonly Pt[], [x, y]: Pt): number {
  let w = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const side = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
    if (ay <= y && by > y && side > 0) w++;
    else if (ay > y && by <= y && side < 0) w--;
  }
  return w;
}

const side = (nx: number, ny: number) => (Math.abs(ny) > Math.abs(nx) ? (ny < 0 ? 'top' : 'bottom') : nx < 0 ? 'left' : 'right');

describe('bevelBands', () => {
  it('meets at a square corner without painting it twice', () => {
    const box: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    // 100 × 20 CSS px: x is CSS px, and y is CSS px × 5.
    const bands = bevelBands(polygonSampler(box, 100, 20), 100, 20, 6, side);
    const top = pointsOf(bands.find((b) => b.key === 'top')!.d);
    const right = pointsOf(bands.find((b) => b.key === 'right')!.d);
    expect(top).toContainEqual(right[right.length - 1]);
    for (let x = 94.5; x < 100; x += 0.5) {
      for (let y = 0.5; y < 6; y += 0.5) {
        const p: Pt = [x, y * 5];
        expect(Math.abs(winding(top, p)) + Math.abs(winding(right, p))).toBeLessThanOrEqual(1);
      }
    }
  });

  it('stops where the face runs out, insets from opposite sides meeting at the middle', () => {
    const circle: Pt[] = Array.from({ length: 120 }, (_, i) => {
      const a = (i / 120) * 2 * Math.PI;
      return [50 + 50 * Math.cos(a), 50 + 50 * Math.sin(a)];
    });
    const [band] = bevelBands(polygonSampler(circle, 30, 30), 30, 30, 20, () => 'all');
    for (const [x, y] of pointsOf(band.d)) {
      // 30 CSS px across: a viewBox unit is 0.3 px.
      const fromCenter = Math.hypot(x - 50, y - 50) * 0.3;
      expect(fromCenter < 1 || fromCenter > 14.9).toBe(true);
    }
  });
});
