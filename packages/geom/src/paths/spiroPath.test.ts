import { describe, expect, it, vi } from 'vitest';
import { pathToAnchors } from './anchors';
import { forEachSegment, PATH_C } from '../commands';
import { cubicPointAt } from './cubicMath';
import { eulerPointAt } from './eulerSpiral';
import { solveSpiro, type SpiroKind, type SpiroPoint } from './spiro';
import { spiroContoursFromControl, spiroContoursOf, spiroControlPath, spiroToPath, type SpiroContour } from './spiroPath';
import { transformPath } from './transformPath';
import { fitPathToRect } from './transform';


const pts = (kind: SpiroKind, ...xy: [number, number][]): SpiroPoint[] => xy.map(([x, y]) => ({ x, y, kind }));
const wave = (): SpiroContour => ({ points: pts('smooth', [0, 0], [80, 70], [170, 10], [260, 100], [300, 220]), closed: false });

/** The furthest any cubic of `path` strays from the nearest point of the solved spirals. */
function worstDeviation(path: ReturnType<typeof spiroToPath>['path'], contour: SpiroContour): number {
  const dense = solveSpiro(contour.points, contour.closed)
    .flatMap((seg) => Array.from({ length: 2001 }, (_, i) => eulerPointAt(seg.spiral!, i / 2000)));
  let worst = 0;
  let cubics = 0;
  forEachSegment(path.commands, path.coords, (cmd, ci, penX, penY) => {
    if (cmd !== PATH_C) return;
    cubics++;
    const c = path.coords.subarray(ci, ci + 6);
    const p0 = { x: penX, y: penY };
    for (let i = 1; i < 20; i++) {
      const q = cubicPointAt(p0, { x: c[0], y: c[1] }, { x: c[2], y: c[3] }, { x: c[4], y: c[5] }, i / 20);
      let near = Infinity;
      for (const p of dense) near = Math.min(near, Math.hypot(p.x - q.x, p.y - q.y));
      worst = Math.max(worst, near);
    }
  }, { x: 0, y: 0 });
  if (cubics === 0) throw new Error('no cubics to measure');
  return worst;
}

describe('spiroToPath', () => {
  it('stays on the solved spirals, splitting a segment into several cubics where one would stray', () => {
    const contour = wave();
    const { path, at } = spiroToPath([contour]);
    // The dense sampling itself is about 0.07 apart, so this is its floor.
    expect(worstDeviation(path, contour)).toBeLessThan(0.08);
    expect(pathToAnchors(path).anchors[0].length).toBeGreaterThan(contour.points.length);
    expect(at[0]).toBe(0);
  });

  it('puts each point on the anchor `at` names', () => {
    const contour = wave();
    const { path, at } = spiroToPath([contour]);
    const anchors = pathToAnchors(path).anchors[0];
    contour.points.forEach((p, i) => {
      expect(anchors[at[i]].x).toBeCloseTo(p.x, 4);
      expect(anchors[at[i]].y).toBeCloseTo(p.y, 4);
    });
  });

  it('closes a closed contour with a curve back to its first point, and numbers anchors across contours', () => {
    const ring: SpiroContour = { points: pts('smooth', [100, 0], [0, 100], [-100, 0], [0, -100]), closed: true };
    const { path, at } = spiroToPath([ring, wave()]);
    const { anchors, closed } = pathToAnchors(path);
    expect(closed).toEqual([true, false]);
    expect(anchors[0][0].inHandle).toBeDefined();
    expect(at[4]).toBe(anchors[0].length);
  });
});

describe('spiroToPath tolerance', () => {
  const bent: SpiroContour = { points: pts('smooth', [0, 0], [50, 50], [100, 0]), closed: false };
  const cubicsOf = (path: ReturnType<typeof spiroToPath>['path']): number =>
    Array.from(path.commands).filter((c) => c === PATH_C).length;

  it('splits a segment past 16 cubics when a tight tolerance needs it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      // This tolerance needs more than 16 pieces and is reachable in float32.

      expect(cubicsOf(spiroToPath([bent], { tolerance: 2e-7 }).path)).toBeGreaterThan(2 * 16);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('warns when a tolerance cannot be met within its piece cap, and rejects one that is not positive', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      spiroToPath([bent], { tolerance: 1e-30 });
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
    expect(() => spiroToPath([bent], { tolerance: 0 })).toThrow(RangeError);
  });
});

describe('spiroContoursOf', () => {
  it('reads a closed two-point contour back as closed', () => {
    const contour: SpiroContour = { points: pts('smooth', [0, 0], [100, 0]), closed: true };
    const { path, at } = spiroToPath([contour]);
    const back = spiroContoursOf(path, contour.points.map((p) => p.kind), at)!;
    expect(back[0].closed).toBe(true);
  });

  it('reads the points back out of the path, after the path has moved', () => {
    const contour = wave();
    const { path, at } = spiroToPath([contour]);
    const moved = transformPath(path, [1, 0, 0, 1, 10, -5]) as typeof path;
    const back = spiroContoursOf(moved, contour.points.map((p) => p.kind), at)!;
    expect(back[0].closed).toBe(false);
    back[0].points.forEach((p, i) => {
      expect(p.x).toBeCloseTo(contour.points[i].x + 10, 3);
      expect(p.y).toBeCloseTo(contour.points[i].y - 5, 3);
    });
  });

  it('reads back a closed contour whose last point repeats its first, and the contour after it', () => {
    const loop: SpiroContour = { points: pts('corner', [0, 0], [100, 0], [0, 0]), closed: true };
    const { path, at } = spiroToPath([loop, wave()]);
    const kinds = [...loop.points, ...wave().points].map((p) => p.kind);
    const back = spiroContoursOf(path, kinds, at)!;
    expect(back).not.toBeNull();
    expect(back[0].closed).toBe(true);
    expect(back[0].points.map((p) => [p.x, p.y])).toEqual([[0, 0], [100, 0], [0, 0]]);
    expect(back[1].points).toHaveLength(wave().points.length);
    expect(back[1].points[0].x).toBeCloseTo(0, 4);
  });

  it('declines an index that is not a whole number', () => {
    const contour: SpiroContour = { points: pts('smooth', [0, 0], [50, 50], [100, 0]), closed: false };
    const { path } = spiroToPath([contour]);
    expect(spiroContoursOf(path, ['smooth', 'smooth'], [0, 1.5])).toBeNull();
  });

  it('declines indexes that do not describe the path', () => {
    const contour = wave();
    const { path, at } = spiroToPath([contour]);
    const kinds = contour.points.map((p) => p.kind);
    expect(spiroContoursOf(path, kinds.slice(1), at)).toBeNull();
    expect(spiroContoursOf(path, kinds, [1, ...at.slice(1)])).toBeNull();
    expect(spiroContoursOf(path, kinds, [...at.slice(0, -1), 999])).toBeNull();
  });
});

describe('spiroContoursFromControl', () => {
  it('keeps kinds point for point when the count holds, and by position when it changes', () => {
    const before: SpiroContour[] = [{
      points: [{ x: 0, y: 0, kind: 'corner' }, { x: 50, y: 50, kind: 'smooth' }, { x: 100, y: 0, kind: 'left' }],
      closed: false,
    }];
    const control = spiroControlPath(before);
    const dragged = transformPath(control, [1, 0, 0, 1, 5, 5]) as typeof control;
    expect(spiroContoursFromControl(dragged, before)[0].points.map((p) => p.kind)).toEqual(['corner', 'smooth', 'left']);
    const fewer = spiroControlPath([{ points: [before[0].points[0], before[0].points[2]], closed: false }]);
    expect(spiroContoursFromControl(fewer, before)[0].points.map((p) => p.kind)).toEqual(['corner', 'left']);
  });

  it('keeps distinct kinds of points that share a place when the count changes', () => {
    const before: SpiroContour[] = [
      { points: [{ x: 0, y: 0, kind: 'corner' }, { x: 50, y: 0, kind: 'smooth' }], closed: false },
      { points: [{ x: 0, y: 0, kind: 'smooth' }, { x: 0, y: 50, kind: 'left' }], closed: false },
    ];
    const grown = spiroControlPath([before[0], { ...before[1], points: [...before[1].points, { x: 30, y: 80, kind: 'smooth' }] }]);
    const kinds = spiroContoursFromControl(grown, before, 'right').map((c) => c.points.map((p) => p.kind));
    expect(kinds).toEqual([['corner', 'smooth'], ['smooth', 'left', 'right']]);
  });

  const kindsOf = (points: SpiroPoint[], before: SpiroPoint[], fallback?: SpiroKind) => {
    const control = spiroControlPath([{ points, closed: false }]);
    return spiroContoursFromControl(control, [{ points: before, closed: false }], fallback)[0].points.map((p) => p.kind);
  };

  it('keeps the kind of a point whose near neighbor was deleted', () => {
    const before = [...pts('corner', [0, 0]), ...pts('smooth', [0.0004, 0], [50, 0])];
    expect(kindsOf(before.slice(1), before)).toEqual(['smooth', 'smooth']);
    expect(kindsOf([before[0], before[2]], before)).toEqual(['corner', 'smooth']);
  });

  it('gives an anchor added on top of a point the fallback kind', () => {
    const before = [...pts('smooth', [0, 0]), ...pts('right', [50, 0]), ...pts('smooth', [100, 0])];
    const added = [before[0], before[1], before[1], before[2]];
    expect(kindsOf(added, before, 'corner')).toEqual(['smooth', 'right', 'corner', 'smooth']);
  });
});

it('reads closed Spiro points after a resize collapses the closing edge', () => {
  const points = [...pts('left', [0, 0]), ...pts('corner', [100, 0], [0, 50])];
  const { path, at } = spiroToPath([{ points, closed: true }]);
  const resized = fitPathToRect(path, { kind: 'rect', x: 0, y: 0, width: 100, height: 0 }) as typeof path;
  expect(spiroContoursOf(resized, points.map(({ kind }) => kind), at)?.[0].points).toHaveLength(3);
  expect(resized.commands).toEqual(path.commands);
});

it('splits a semicircle whose worst cubic error lies between the old probes', () => {
  const contour = { points: pts('smooth', [1, 0], [-1, 0]), closed: true };
  const { path } = spiroToPath([contour], { tolerance: 0.0043827 });
  expect(Array.from(path.commands).filter((cmd) => cmd === PATH_C)).toHaveLength(4);
});

it('rebases a short distant Spiro to preserve its endpoints within tolerance', () => {
  const points = pts('smooth', [10000.0002, 0], [10000.1002, 0]);
  const { path, at } = spiroToPath([{ points, closed: false }]);
  const back = spiroContoursOf(path, ['smooth', 'smooth'], at)!;
  expect(path.origin).toBeDefined();
  expect(back[0].points.map(({ x }, i) => Math.abs(x - points[i].x)).every((error) => error < 1e-5)).toBe(true);
});

it('rejects metadata that leaves the tail of an open contour unclaimed', () => {
  const contour = wave();
  const { path, at } = spiroToPath([contour]);
  const kinds = contour.points.map((p) => p.kind);
  expect(spiroContoursOf(path, kinds, at)).not.toBeNull();
  expect(spiroContoursOf(path, kinds.slice(0, -1), at.slice(0, -1))).toBeNull();
});

it('rebases near a short Spiro even with a distant long contour', () => {
  const long = pts('smooth', [-10000, 0], [0, 0]);
  const short = pts('smooth', [10000.0002, 0], [10000.1002, 0]);
  const { path, at } = spiroToPath([{ points: long, closed: false }, { points: short, closed: false }]);
  const back = spiroContoursOf(path, ['smooth', 'smooth', 'smooth', 'smooth'], at)!;
  expect(back[0].points).toEqual(long);
  back[1].points.forEach(({ x }, i) => expect(Math.abs(x - short[i].x)).toBeLessThan(1e-5));
});
