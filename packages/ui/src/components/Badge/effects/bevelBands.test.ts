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

  it('runs its outer edge through a corner that falls between samples', () => {
    const box: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const bands = bevelBands(polygonSampler(box, 101, 20), 101, 20, 6, side);
    const top = pointsOf(bands.find((b) => b.key === 'top')!.d);
    expect(top.some(([x, y]) => Math.abs(x - 100) < 1e-6 && Math.abs(y) < 1e-6)).toBe(true);
  });

  for (const [name, keyFor] of [
    ['one band for the right and bottom', (nx: number, ny: number) => (nx > 0.5 || ny > 0.5 ? 'rb' : 'tl')],
    ['one band all round', () => 'all'],
  ] as const) {
    it(`miters a square corner inside ${name}`, () => {
      const box: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
      // 100 × 20 CSS px: the inset corner at (94, 14) px is (94, 70) in the viewBox.
      const bands = bevelBands(polygonSampler(box, 100, 20), 100, 20, 6, keyFor);
      const pts = bands.flatMap((b) => pointsOf(b.d));
      expect(pts.some(([x, y]) => Math.abs(x - 94) < 1e-6 && Math.abs(y - 70) < 1e-6)).toBe(true);
      for (const band of bands) expect(crossings(pointsOf(band.d))).toBe(0);
    });
  }

  it('splits a sharp tip between its two bands along the bisector', () => {
    // A tip of 60° pointing right: the box is as tall as the tip's sides are long.
    const height = 200 * Math.tan(Math.PI / 6);
    const tri: Pt[] = [[0, 0], [100, 50], [0, 100]];
    const bands = bevelBands(polygonSampler(tri, 100, height), 100, height, 6, (_nx, ny) => (ny < 0 ? 'up' : ny > 0 ? 'down' : 'left'));
    const polys = bands.map((b) => pointsOf(b.d));
    const tan = Math.tan(Math.PI / 6);
    for (let x = 70; x < 100; x += 0.37) {
      for (let y = 30; y < 70; y += 0.41) {
        const cy = (y * height) / 100;
        const fromUp = (cy - x * tan) * Math.cos(Math.PI / 6);
        const fromDown = (height - cy - x * tan) * Math.cos(Math.PI / 6);
        if (fromUp <= 0 || fromDown <= 0) continue;
        const covered = polys.filter((poly) => winding(poly, [x, y]) !== 0).length;
        expect(covered).toBeLessThanOrEqual(1);
        if (Math.min(fromUp, fromDown) < 5.9) expect(covered).toBe(1);
      }
    }
  });
});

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
