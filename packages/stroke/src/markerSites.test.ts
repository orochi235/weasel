import { describe, it, expect } from 'vitest';
import { markerSites } from './markerSites';
import type { Polyline } from '@weasel-js/geom/tessellate';

const ALL = { start: true, mid: true, end: true };

/** (0,0) -> (10,0), two authored anchors. */
function straight(): Polyline {
  return {
    points: [0, 0, 10, 0],
    closed: false,
    anchorA: new Uint32Array([0, 1]),
    anchorB: new Uint32Array([0, 1]),
    anchorT: new Float32Array([0, 0]),
  };
}

/** (0,0) -> (10,0) -> (10,10): one interior authored anchor at the corner. */
function bent(): Polyline {
  return {
    points: [0, 0, 10, 0, 10, 10],
    closed: false,
    anchorA: new Uint32Array([0, 1, 2]),
    anchorB: new Uint32Array([0, 1, 2]),
    anchorT: new Float32Array([0, 0, 0]),
  };
}

describe('markerSites', () => {
  it('puts the end marker on the last point, pointing along travel', () => {
    const end = markerSites(straight(), { start: false, mid: false, end: true });
    expect(end).toHaveLength(1);
    expect(end[0]).toMatchObject({ role: 'end', x: 10, y: 0 });
    expect(end[0].angle).toBeCloseTo(0, 6);
  });

  it('reverses the start marker so both heads point outward', () => {
    const start = markerSites(straight(), { start: true, mid: false, end: false });
    expect(start).toHaveLength(1);
    expect(start[0]).toMatchObject({ role: 'start', x: 0, y: 0 });
    expect(Math.abs(start[0].angle)).toBeCloseTo(Math.PI, 6);
  });

  it('places a mid marker on the bisector at an interior anchor', () => {
    const mid = markerSites(bent(), { start: false, mid: true, end: false });
    expect(mid).toHaveLength(1);
    expect(mid[0]).toMatchObject({ role: 'mid', x: 10, y: 0 });
    // Arriving +X, leaving +Y — the bisector is 45°.
    expect(mid[0].angle).toBeCloseTo(Math.PI / 4, 6);
  });

  it('emits no mid marker on a two-anchor run', () => {
    expect(markerSites(straight(), { start: false, mid: true, end: false })).toEqual([]);
  });

  it('skips flattened curve samples, keeping only authored anchors', () => {
    // Interior samples carry A !== B, marking them as curve interior.
    const curve: Polyline = {
      points: [0, 0, 3, 1, 6, 1, 10, 0],
      closed: false,
      anchorA: new Uint32Array([0, 0, 0, 1]),
      anchorB: new Uint32Array([0, 1, 1, 1]),
      anchorT: new Float32Array([0, 0.3, 0.7, 0]),
    };
    expect(markerSites(curve, { start: false, mid: true, end: false })).toEqual([]);
  });

  it('gives a closed subpath no start or end', () => {
    const loop: Polyline = { ...bent(), closed: true };
    const sites = markerSites(loop, ALL);
    expect(sites.some((s) => s.role === 'start' || s.role === 'end')).toBe(false);
  });

  it('puts a mid marker on every vertex of a closed subpath but its first, the last included', () => {
    const square: Polyline = {
      points: [0, 0, 10, 0, 10, 10, 0, 10],
      closed: true,
      anchorA: new Uint32Array([0, 1, 2, 3]),
      anchorB: new Uint32Array([0, 1, 2, 3]),
      anchorT: new Float32Array([0, 0, 0, 0]),
    };
    const mids = markerSites(square, { start: false, mid: true, end: false });
    expect(mids.map((s) => [s.x, s.y])).toEqual([[10, 0], [10, 10], [0, 10]]);
    // The last vertex turns from going -x to going -y, back to the start.
    expect(mids[2].angle).toBeCloseTo(-3 * Math.PI / 4, 6);
  });

  it('returns nothing when no marker was asked for', () => {
    expect(markerSites(bent(), { start: false, mid: false, end: false })).toEqual([]);
  });

  it('places start and end heads on a zero-length line, facing the x axis as SVG does', () => {
    const dot: Polyline = {
      points: [5, 5, 5, 5], closed: false,
      anchorA: new Uint32Array([0, 1]), anchorB: new Uint32Array([0, 1]), anchorT: new Float32Array([0, 0]),
    };
    const sites = markerSites(dot, ALL);
    expect(sites.map((s) => s.role)).toEqual(['start', 'end']);
    expect(sites[0]).toMatchObject({ x: 5, y: 5 });
    expect(Math.abs(sites[0].angle)).toBeCloseTo(Math.PI, 6);
    expect(sites[1]).toMatchObject({ x: 5, y: 5, angle: 0 });
  });

  it('still places no head on a lone point', () => {
    expect(markerSites({ points: [5, 5], closed: false }, ALL)).toEqual([]);
  });
});

describe('markerSites at a mid vertex repeating a neighbor', () => {
  const run = (points: number[]): Polyline => {
    const n = points.length / 2;
    return {
      points, closed: false,
      anchorA: Uint32Array.from({ length: n }, (_, i) => i),
      anchorB: Uint32Array.from({ length: n }, (_, i) => i),
      anchorT: new Float32Array(n),
    };
  };
  const mids = (points: number[]) => markerSites(run(points), { start: false, mid: true, end: false });

  it('points along the leaving direction when the vertex repeats the start', () => {
    const [mid, ...rest] = mids([0, 0, 0, 0, 20, 0]);
    expect(rest).toEqual([]);
    expect(mid).toMatchObject({ role: 'mid', x: 0, y: 0 });
    expect(mid.angle).toBeCloseTo(0, 9);
  });

  it('points along the arriving direction when the vertex repeats the end', () => {
    const [mid, ...rest] = mids([0, 0, 0, 20, 0, 20]);
    expect(rest).toEqual([]);
    expect(mid).toMatchObject({ role: 'mid', x: 0, y: 20 });
    expect(mid.angle).toBeCloseTo(Math.PI / 2, 9);
  });

  it('points along x on a path that never leaves its point', () => {
    const got = mids([5, 5, 5, 5, 5, 5]);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ x: 5, y: 5, angle: 0 });
  });
});

describe('markerSites with insets that meet', () => {
  it('sits both heads on the line\'s ends when the insets eat it together', () => {
    const got = markerSites(bent(), { start: true, mid: false, end: true }, false, { start: 12, end: 12 });
    expect(got[0]).toMatchObject({ role: 'start', x: 0, y: 0 });
    expect(got[1]).toMatchObject({ role: 'end', x: 10, y: 10 });
    expect(got[1].angle).toBeCloseTo(Math.PI / 2, 9);
  });
});
