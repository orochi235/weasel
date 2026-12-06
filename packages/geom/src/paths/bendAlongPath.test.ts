import { describe, expect, it } from 'vitest';
import { linePath, rectPath } from './builder';
import { boundsOfPath } from './bounds';
import { pathFromD } from './pathFromD';
import { bendAlongPath } from './bendAlongPath';
import { pathToCubicContours } from './cubicContours';

describe('bendAlongPath', () => {
  it('lays a shape along a straight spine, stretched to its length', () => {
    const b = boundsOfPath(bendAlongPath(rectPath(0, 0, 10, 4), linePath({ x: 100, y: 50 }, { x: 200, y: 50 }))!);
    expect(b.x).toBeCloseTo(100, 3);
    expect(b.width).toBeCloseTo(100, 3);
    expect(b.y).toBeCloseTo(48, 3);
    expect(b.height).toBeCloseTo(4, 3);
  });

  it('keeps a sharp spine corner sharp, heading each leg along itself up to the corner', () => {
    const spine = pathFromD('M0 0 L100 0 L100 100');
    const out = bendAlongPath(pathFromD('M0 -5 L90 -5 L200 -5 L200 5 L0 5 Z'), spine)!;
    const pts: [number, number][] = [];
    for (let i = 0; i < out.coords.length; i += 2) pts.push([out.coords[i]!, out.coords[i + 1]!]);
    expect(pts.some(([x, y]) => Math.abs(x - 90) < 1e-3 && Math.abs(y + 5) < 1e-3)).toBe(true);
  });

  it('keeps its width with natural fit', () => {
    const out = bendAlongPath(rectPath(0, 0, 10, 4), linePath({ x: 100, y: 50 }, { x: 200, y: 50 }), { fit: 'natural' })!;
    expect(boundsOfPath(out).width).toBeCloseTo(10, 3);
  });

  it('bends a straight edge round a curved spine, within tolerance, keeping the shape upright', () => {
    // Half a circle of radius 50 about (50, 0), over the top.
    const spine = pathFromD('M 0 0 A 50 50 0 0 1 100 0');
    const out = bendAlongPath(rectPath(0, 0, 100, 10), spine, { tolerance: 0.1, baseline: 1 })!;
    const [contour] = pathToCubicContours(out);
    expect(contour!.segs.length).toBeGreaterThan(4);
    for (const seg of contour!.segs) {
      for (const t of [0.25, 0.5, 0.75]) {
        // Upright along an arch, the strip's top is outside it: radius 50 to 60.
        const u = 1 - t;
        const c = seg.c;
        const x = u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6];
        const y = u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7];
        const r = Math.hypot(x - 50, y);
        expect(r).toBeGreaterThan(49.7);
        expect(r).toBeLessThan(60.3);
      }
    }
  });

  it('mirrors the shape across the spine with flip', () => {
    const out = bendAlongPath(rectPath(0, 0, 10, 4), linePath({ x: 0, y: 0 }, { x: 10, y: 0 }), { baseline: 0, flip: true })!;
    expect(boundsOfPath(out).y).toBeCloseTo(-4, 3);
  });

  it('answers null for a spine with no length', () => {
    expect(bendAlongPath(rectPath(0, 0, 1, 1), linePath({ x: 5, y: 5 }, { x: 5, y: 5 }))).toBeNull();
  });
});

describe('bendAlongPath and what it leaves out', () => {
  it('bends a shape the same with an isolated move added', () => {
    const spine = linePath({ x: 0, y: 0 }, { x: 100, y: 0 });
    const plain = boundsOfPath(bendAlongPath(pathFromD('M0 0 L10 0 L10 4 L0 4 Z'), spine)!);
    const moved = boundsOfPath(bendAlongPath(pathFromD('M0 0 L10 0 L10 4 L0 4 Z M1000 1000'), spine)!);
    expect(moved.x).toBeCloseTo(plain.x, 6);
    expect(moved.y).toBeCloseTo(plain.y, 6);
    expect(moved.width).toBeCloseTo(100, 6);
    expect(moved.height).toBeCloseTo(4, 6);
  });

  it('leaves a contour of no length out of the box it stretches', () => {
    const spine = linePath({ x: 0, y: 0 }, { x: 100, y: 0 });
    const out = bendAlongPath(pathFromD('M0 0 L10 0 L10 4 L0 4 Z M500 500 L500 500'), spine)!;
    expect(boundsOfPath(out).width).toBeCloseTo(100, 6);
  });
});

/** Points along every segment of `path`, in its own space. */
const tracePoints = (path: Parameters<typeof pathToCubicContours>[0]): { x: number; y: number }[] =>
  pathToCubicContours(path).flatMap(({ segs }) => segs.flatMap(({ c }) => [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((t) => {
    const u = 1 - t;
    return {
      x: u * u * u * c[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6],
      y: u * u * u * c[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * c[7],
    };
  })));

/** Distance from `p` to the closed polygon through `poly`. */
const toOutline = (p: { x: number; y: number }, poly: [number, number][]): number => Math.min(...poly.map(([ax, ay], i) => {
  const [bx, by] = poly[(i + 1) % poly.length]!;
  const dx = bx - ax, dy = by - ay;
  const u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - ax - dx * u, p.y - ay - dy * u);
}));

describe('bendAlongPath at spine corners and gaps', () => {
  const spine = pathFromD('M0 0 L50 0 L50 50');

  it('cuts the inner side of a sharp spine corner back to where its legs cross, within tolerance', () => {
    const out = bendAlongPath(pathFromD('M0 0 L100 0 L100 10 L0 10 Z'), spine, { baseline: 0 })!;
    const exact: [number, number][] = [[0, 0], [50, 0], [50, 50], [40, 50], [40, 10], [0, 10]];
    for (const p of tracePoints(out)) expect(toOutline(p, exact)).toBeLessThan(0.5);
    expect(tracePoints(out).some((p) => Math.hypot(p.x - 40, p.y - 10) < 1e-3)).toBe(true);
  });

  it('carries the outer side of a sharp spine corner on to a miter, within tolerance', () => {
    const out = bendAlongPath(pathFromD('M0 -10 L100 -10 L100 0 L0 0 Z'), spine, { baseline: 1 })!;
    const exact: [number, number][] = [[0, 0], [50, 0], [50, 50], [60, 50], [60, -10], [0, -10]];
    for (const p of tracePoints(out)) expect(toOutline(p, exact)).toBeLessThan(0.5);
    expect(tracePoints(out).some((p) => Math.hypot(p.x - 60, p.y + 10) < 1e-3)).toBe(true);
  });

  it('follows a spine feature that falls between even samples', () => {
    const spike = pathFromD('M0 0 L100 0 L103 4 L106 0 L10000 0');
    const out = bendAlongPath(pathFromD('M0 0 L100 0'), spike)!;
    expect(Math.max(...tracePoints(out).map((p) => p.y))).toBeGreaterThan(3.5);
  });

  it('follows a bump too gentle to be a corner that falls between even samples', () => {
    const bump = pathFromD('M0 0 L100 0 L105 0.75 L110 0 L10000 0');
    const out = bendAlongPath(pathFromD('M0 0 L100 0'), bump)!;
    expect(Math.max(...tracePoints(out).map((p) => p.y))).toBeGreaterThan(0.4);
  });

  it('bridges a gap between spine subpaths straight rather than fitting a curve across it', () => {
    const gapped = pathFromD('M0 0 L50 0 M50 50 L100 50');
    const out = bendAlongPath(pathFromD('M0 0 L100 0'), gapped)!;
    for (const p of tracePoints(out)) {
      expect(Math.min(Math.abs(p.y), Math.abs(p.y - 50), Math.abs(p.x - 50))).toBeLessThan(1e-3);
    }
  });
});
