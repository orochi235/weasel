import { describe, it, expect } from 'vitest';
import { PATH_C, PATH_M } from '../commands';
import type { Path, PolygonPath } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { boundsOfPath } from './bounds';
import { PathBuilder } from './builder';
import { pathToCubicContours } from './cubicContours';
import { growRegion } from './growRegion';
import { mergeRegion } from './mergeRegion';
import { pathFromD } from './pathFromD';
import { pathToD } from './pathToD';

const inPath = (p: Path, x: number, y: number) => pathContainsPoint(p, x, y, { flattenTolerance: 1e-4 });

/** Every grid point is filled by `merged` exactly where it is by `src`. */
function expectSameRegion(src: Path, merged: Path, step: number): void {
  const b = boundsOfPath(src);
  for (let y = b.y - step; y <= b.y + b.height + step; y += step) {
    for (let x = b.x - step; x <= b.x + b.width + step; x += step) {
      if (inPath(merged, x, y) !== inPath(src, x, y)) throw new Error(`(${x}, ${y}) differs`);
    }
  }
}

/** Points on `p`'s edges with fill on both sides, probed `e` either side of
 *  each segment's middle. */
function edgesInsideFill(p: PolygonPath, e: number): number {
  let n = 0;
  for (const { segs } of pathToCubicContours(p)) {
    for (const { c } of segs) {
      const x = (c[0] + 3 * c[2] + 3 * c[4] + c[6]) / 8,
        y = (c[1] + 3 * c[3] + 3 * c[5] + c[7]) / 8;
      const dx = c[6] + c[4] - c[2] - c[0],
        dy = c[7] + c[5] - c[3] - c[1];
      const l = Math.hypot(dx, dy);
      if (l === 0) continue;
      const nx = (dy / l) * e,
        ny = (-dx / l) * e;
      if (inPath(p, x + nx, y + ny) && inPath(p, x - nx, y - ny)) n++;
    }
  }
  return n;
}

const contourCount = (p: PolygonPath) => p.commands.filter((c) => c === PATH_M).length;

describe('mergeRegion', () => {
  it('joins two overlapping squares into one outline', () => {
    const src = pathFromD('M0 0 L10 0 L10 10 L0 10 Z M5 5 L15 5 L15 15 L5 15 Z');
    expect(edgesInsideFill(src, 0.01)).toBeGreaterThan(0);
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(1);
    expect(edgesInsideFill(m, 0.01)).toBe(0);
    expectSameRegion(src, m, 0.5);
  });

  it('keeps the curves of two overlapping circles', () => {
    const circle = (cx: number) =>
      `M${cx + 10} 0 A10 10 0 0 1 ${cx - 10} 0 A10 10 0 0 1 ${cx + 10} 0 Z`;
    const src = pathFromD(`${circle(0)} ${circle(12)}`);
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(1);
    expect(m.commands).toContain(PATH_C);
    expect(edgesInsideFill(m, 0.01)).toBe(0);
    expectSameRegion(src, m, 0.7);
  });

  it('drops a contour lying wholly inside the fill and keeps a hole', () => {
    const src = pathFromD('M0 0 L30 0 L30 30 L0 30 Z M5 5 L5 10 L10 10 L10 5 Z M20 20 L25 20 L25 25 L20 25 Z');
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(2);
    expectSameRegion(src, m, 0.5);
  });

  it('answers a path with nothing to cut unchanged', () => {
    const d = 'M0 0 L10 0 L10 10 L0 10 Z M3 3 L3 6 L6 6 L6 3 Z';
    expect(pathToD(mergeRegion(pathFromD(d)))).toBe(pathToD(pathFromD(d)));
  });

  it('leaves no edge inside the fill of a grown outline', () => {
    // A stem with a bowl meeting it at inside corners that do not cross when grown.
    const src = pathFromD('M0 0 L2 0 L2 4 C3 3 6 3 6 6 C6 9 3 9 2 8 L2 9 L0 9 Z');
    const grown = growRegion(src, 0.4, { tolerance: 0.001 });
    expect(edgesInsideFill(grown, 0.002), 'the grown outline has edges inside its fill').toBeGreaterThan(0);
    const m = mergeRegion(grown, { tolerance: 0.001 });
    expect(edgesInsideFill(m, 0.002)).toBe(0);
    expectSameRegion(grown, m, 0.13);
  });

  it('cuts two rounded corners crossing nearly tangent cleanly (synthetic bold on a bake, 0.001 em apart)', () => {
    const grown = growRegion(pathFromD('M0 -0.001h0.02v0.02h-0.02Z M0 0h0.021v0.1h-0.021Z'), 1 / 75, { join: 'round', tolerance: 0.0005 });
    const m = mergeRegion(grown, { tolerance: 0.0005 });
    expect(contourCount(m)).toBe(1);
    expect(edgesInsideFill(m, 2e-4)).toBe(0);
    expectSameRegion(grown, m, 0.002);
  });

  it('keeps an edge two contours share once, and none inside the fill (shrunk from text\'s synthetic bold property)', () => {
    for (const d of [
      'M0 0 L2 0 L2 3 L0 3 Z M0 0 L2 0 L2 2 L0 2 Z',
      'M0 0 L2 0 L2 1 L0 1 Z M1 0 L3 0 L3 1 L1 1 Z',
      'M0.0000001 0 L2 0 L2 2 L0.0000001 2 Z M0 0 L2 0 L2 3 L0 3 Z',
    ]) {
      const src = pathFromD(d);
      const m = mergeRegion(src);
      expect(contourCount(m), d).toBe(1);
      expect(edgesInsideFill(m, 0.01), d).toBe(0);
      // The near-shared corner welds within the snap, which moves the region by 1e-7 there.
      if (!d.startsWith('M0.0000001')) expectSameRegion(src, m, 0.29);
    }
  });

  it('merges a contour drawn twice, and drops the spike two nearly tangent arcs leave (shrunk from text\'s property)', () => {
    const twice = growRegion(pathFromD('M0 0 L0.02 0 L0.02 0.02 L0 0.02 Z M0 0 L0.02 0 L0.02 0.02 L0 0.02 Z'), 0.01,
      { join: 'round', tolerance: 0.0005 });
    const once = mergeRegion(twice, { tolerance: 0.0005 });
    expect(contourCount(once)).toBe(1);
    expect(edgesInsideFill(once, 1e-3)).toBe(0);
    const offset = growRegion(pathFromD('M0.09 -0.005 L0.19 -0.005 L0.19 0.095 L0.09 0.095 Z M0.1 0 L0.2 0 L0.2 0.1 L0.1 0.1 Z'),
      1 / 75, { join: 'round', tolerance: 0.0005 });
    expect(edgesInsideFill(mergeRegion(offset, { tolerance: 0.0005 }), 1e-3)).toBe(0);
  });
});

describe('mergeRegion on open subpaths a fill does not close', () => {
  it('winds them as it does when a fill closes them, since it closes every subpath', () => {
    const open = pathFromD('M0 0 L0 10 L10 10 L10 0') as PolygonPath;
    const closes = mergeRegion({ ...open, openFill: 'close' });
    expect(pathToD(mergeRegion({ ...open, openFill: 'none' }))).toBe(pathToD(closes));
  });
});

describe('mergeRegion where three edges cross at one point', () => {
  it('cuts every edge there at one shared point, leaving no ring open', () => {
    for (const turn of [[0.3, 1.4, 2.5], [0.1, 1.2, 2.2], [0.7, 1.9, 2.8], [0.05, 1.1, 2.0]]) {
      const rect = (a: number) => {
        const c = Math.cos(a), s = Math.sin(a);
        const pts = [[-10, 0], [10, 0], [10, 10], [-10, 10]].map(([x, y]) => [x * c - y * s + 3.7, x * s + y * c + 1.3]);
        return `M${pts.map((q) => q.join(' ')).join(' L')} Z`;
      };
      const src = pathFromD(turn.map(rect).join(' '));
      const m = mergeRegion(src);
      expect(edgesInsideFill(m, 0.01)).toBe(0);
      expectSameRegion(src, m, 0.37);
    }
  });

  it('throws for a tolerance that is not a positive finite number', () => {
    const two = pathFromD('M0 0H10V10H0Z M5 5H15V15H5Z');
    for (const tolerance of [0, -0.01]) expect(() => mergeRegion(two, { tolerance })).toThrow(RangeError);
  });

  it('keeps a contour whole where near-duplicate vertices leave gaps wider than the weld', () => {
    // Each corner's two short edges are dropped, leaving a gap of 1.6e-5 against a weld of 1e-5.
    const src = pathFromD('M0 0L10 0L10 0.000008L10 0.000016L10 10L0 10L0 9.999992L0 9.999984Z M5 5H15V15H5Z');
    const merged = mergeRegion(src);
    expect(merged.commands.filter((c) => c === PATH_M)).toHaveLength(1);
    expectSameRegion(src, merged, 0.5);
  });

  it('joins a short edge lying along a long one at a tilt too small to see', () => {
    const src = pathFromD('M0 0 L1000 0 L1000 100 L0 100 Z M10 0 L10 -10 L20 -10 L20 0.000009 Z');
    const merged = mergeRegion(src);
    expect(merged.commands.filter((c) => c === PATH_M)).toHaveLength(1);
    expectSameRegion(src, merged, 3.3);
  });
});

describe('mergeRegion where outlines touch at a point', () => {
  it('keeps each a contour of its own', () => {
    const src = pathFromD('M0 0 H10 V10 H0 Z M0 0 H-10 V-10 H0 Z M20 0 V10 H30 V0 Z');
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(3);
    expectSameRegion(src, m, 0.7);
  });

  it('splits one contour drawing both outlines, alone or beside another', () => {
    const lobes = 'M0 0 H10 V10 H0 V0 H-10 V-10 H0 Z';
    expect(pathToD(mergeRegion(pathFromD(lobes)))).toBe('M0 0L10 0L10 10L0 10ZM0 0L-10 0L-10 -10L0 -10Z');
    expect(pathToD(mergeRegion(pathFromD(`${lobes} M20 0 V10 H30 V0 Z`)))).toMatch(/^M0 0L10 0L10 10L0 10ZM0 0L-10 0L-10 -10L0 -10Z/);
  });
});

describe('mergeRegion on a long edge', () => {
  it('cuts the edge where another crosses it near its end, however small a share of its length that is', () => {
    const src = new PathBuilder().moveTo(0, 0).lineTo(1e7, 0).lineTo(1e7, 20).lineTo(0, 20).close()
      .moveTo(0.5, -10).lineTo(1, -10).lineTo(1, 10).lineTo(0.5, 10).close().build();
    expect(pathToD(mergeRegion(src))).toBe('M0 0L0.5 0L0.5 -10L1 -10L1 0L10000000 0L10000000 20L0 20Z');
  });
});

describe('mergeRegion on a curve that crosses itself', () => {
  it('cuts the curve where it crosses itself, tracing each lobe as an outline of its own', () => {
    const src = pathFromD('M36 0 C-28 12 -28 -40 36 36 Z');
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(2);
    expect(edgesInsideFill(m, 0.01)).toBe(0);
    expectSameRegion(src, m, 0.7);
  });
});

describe('mergeRegion on a curve drawn again split differently', () => {
  const curves = (p: PolygonPath) => Array.from(p.commands).filter((c) => c === PATH_C).length;
  it('traces the shared curve once, drawn the same way or the opposite', () => {
    const same = mergeRegion(pathFromD('M0 0 Q10 20 20 0 Z M0 0 Q5 10 10 10 Q15 10 20 0 Z'));
    expect(contourCount(same)).toBe(1);
    expect(curves(same)).toBe(2);
    expect(edgesInsideFill(same, 0.01)).toBe(0);
    const opposite = mergeRegion(pathFromD('M0 0 Q10 20 20 0 Z M20 0 Q15 10 10 10 Q5 10 0 0 Z'));
    expect(opposite.commands).toHaveLength(0);
  });

  it('traces a curve another outline shares part of once', () => {
    const src = pathFromD('M0 0 Q10 20 20 0 Z M0 0 Q5 10 10 10 L10 0 Z');
    const m = mergeRegion(src);
    expect(contourCount(m)).toBe(1);
    expect(curves(m)).toBe(2);
    expectSameRegion(src, m, 0.7);
  });
});

describe('mergeRegion on one edge written two ways', () => {
  it('keeps an edge drawn once as a line and once as a straight cubic once', () => {
    const m = mergeRegion(pathFromD('M0 0 H10 V10 H0 Z M0 0 C1 0 2 0 10 0 V10 H0 Z'));
    expect(pathToD(m)).toBe('M0 0L10 0L10 10L0 10Z');
  });
});
