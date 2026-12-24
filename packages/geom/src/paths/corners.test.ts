import { describe, expect, it } from 'vitest';
import { PATH_C, PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { polygonFromPoints } from './builder';
import { boundsOfPath } from './bounds';
import {
  cornerCuts, cornerFrameAt, cornerFrames, remapPerAnchor, resolveCorners,
  resolveCornersWithSources,
} from './corners';
import { withCorner, type CornerSpec } from './cornerSpec';
import { CORNER_KEYWORDS, cornerShapeK } from './cornerShape';
import { anchorsToPath, pathToAnchors } from './anchors';
import { pathFromD } from './pathFromD';
import { pathContainsPoint } from '../pathHitTest';
import { tessellate } from '../tessellate/tessellate';
import { pathSignedArea } from './winding';

const square = (): PolygonPath =>
  polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

const withAll = (path: PolygonPath, spec: CornerSpec): PolygonPath =>
  [0, 1, 2, 3].reduce((p, i) => withCorner(p, i, spec), path);

const points = (p: PolygonPath): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < p.coords.length; i += 2) out.push([p.coords[i], p.coords[i + 1]]);
  return out;
};

describe('resolveCorners', () => {
  it('returns a path with no corners as itself', () => {
    const p = square();
    expect(resolveCorners(p)).toBe(p);
  });

  it('bevels a corner with a straight cut `radius` along each edge', () => {
    const out = resolveCorners(withCorner(square(), 1, { shape: 'bevel', radius: 10 }));
    expect(out.corners).toBeUndefined();
    expect([...out.commands]).toEqual([PATH_M, PATH_L, PATH_L, PATH_L, PATH_L, PATH_Z]);
    expect(points(out)).toEqual([[0, 0], [90, 0], [100, 10], [100, 100], [0, 100]]);
  });

  it('rounds a square corner with a quarter arc of the given radius', () => {
    const out = resolveCorners(withCorner(square(), 1, { shape: 'round', radius: 10 }));
    expect([...out.commands]).toEqual([PATH_M, PATH_L, PATH_C, PATH_L, PATH_L, PATH_Z]);
    const k = (4 / 3) * Math.tan(Math.PI / 8) * 10;
    const pts = points(out);
    expect(pts[1]).toEqual([90, 0]);
    expect(pts[2][0]).toBeCloseTo(90 + k, 4);
    expect(pts[2][1]).toBeCloseTo(0, 4);
    expect(pts[3][0]).toBeCloseTo(100, 4);
    expect(pts[3][1]).toBeCloseTo(10 - k, 4);
    expect(pts[4]).toEqual([100, 10]);
  });

  it('scoops a corner with an arc centered on the anchor', () => {
    const out = resolveCorners(withCorner(square(), 1, { shape: 'scoop', radius: 10 }));
    const pts = points(out);
    expect(pts[1]).toEqual([90, 0]);
    // The first control leaves (90, 0) straight down, into the shape.
    expect(pts[2][0]).toBeCloseTo(90, 4);
    expect(pts[2][1]).toBeGreaterThan(0);
    // The second arrives at (100, 10) moving right, back out to the edge.
    expect(pts[3][1]).toBeCloseTo(10, 4);
    expect(pts[3][0]).toBeLessThan(100);
    expect(pts[4]).toEqual([100, 10]);
  });

  it('cuts the first anchor of a closed subpath across the seam', () => {
    const out = resolveCorners(withCorner(square(), 0, { shape: 'bevel', radius: 10 }));
    expect(points(out)).toEqual([[10, 0], [100, 0], [100, 100], [0, 100], [0, 10]]);
    expect(out.commands[out.commands.length - 1]).toBe(PATH_Z);
  });

  it('cuts the first anchor of a subpath closed by a line back to its start, set on either copy', () => {
    const p = pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z');
    const want = [[10, 0], [100, 0], [100, 100], [0, 100], [0, 10]];
    expect(points(resolveCorners(withCorner(p, 0, { shape: 'bevel', radius: 10 })))).toEqual(want);
    expect(points(resolveCorners(withCorner(p, 4, { shape: 'bevel', radius: 10 })))).toEqual(want);
    expect(cornerFrameAt(p, 0)?.halfAngle).toBeCloseTo(Math.PI / 4);
  });

  it('clamps two corners on one edge so their cuts meet and never overlap', () => {
    const p = withCorner(withCorner(square(), 0, { shape: 'bevel', radius: 80 }), 1, {
      shape: 'bevel', radius: 80,
    });
    const pts = points(resolveCorners(p));
    // The top edge is 100 long; both cuts scale to 50 and meet at its middle.
    expect(pts[0]).toEqual([50, 0]);
    expect(pts).toContainEqual([50, 0]);
    expect(pts.filter(([x, y]) => x === 50 && y === 0).length).toBeGreaterThanOrEqual(1);
    for (const [x] of pts) expect(x).toBeGreaterThanOrEqual(0);
    const b = boundsOfPath(resolveCorners(p));
    expect(b.width).toBeCloseTo(100, 4);
  });

  it('leaves the ends of an open path and a straight-through anchor alone', () => {
    const line = withCorner(withCorner(
      pathFromD('M 0 0 L 50 0 L 100 0'),
      0, { shape: 'round', radius: 5 }), 1, { shape: 'round', radius: 5 });
    expect(points(resolveCorners(line))).toEqual([[0, 0], [50, 0], [100, 0]]);
  });

  it('cuts a corner between two curves along each curve', () => {
    const p = pathFromD('M 0 0 C 30 0 60 0 100 0 C 100 30 100 60 100 100 L 0 100 Z');
    const out = resolveCorners(withCorner(p, 1, { shape: 'bevel', radius: 10 }));
    const b = boundsOfPath(out);
    expect(b.x).toBeCloseTo(0, 4);
    expect(b.width).toBeCloseTo(100, 3);
    // The anchor itself is cut away.
    expect(points(out)).not.toContainEqual([100, 0]);
  });

  it('meets a curve leaving the corner in its direction of travel', () => {
    const p = withCorner(pathFromD('M -10 0 L 0 0 Q 0 1 2 -1') as PolygonPath, 1, { shape: 'round', radius: 0.6 });
    const [cut] = cornerCuts(p);
    const last = cut!.pieces.at(-1)!;
    expect(last.kind).toBe('cubic');
    if (last.kind !== 'cubic') return;
    // The quadratic's travel where the cut rejoins it is near (2, -1); the cut must arrive going that way.
    expect((last.to.x - last.c2.x) * 2 - (last.to.y - last.c2.y)).toBeGreaterThan(0);
  });

  it('is memoized per path', () => {
    const p = withCorner(square(), 1, { shape: 'round', radius: 10 });
    expect(resolveCorners(p)).toBe(resolveCorners(p));
  });
});

describe('resolveCornersWithSources', () => {
  it("maps each expanded anchor to its source anchor, a corner's points to the corner", () => {
    const { path, anchorSources } = resolveCornersWithSources(
      withCorner(square(), 1, { shape: 'round', radius: 10 }));
    expect(path.commands.length - 1).toBe(5);
    expect([...anchorSources!]).toEqual([0, 1, 1, 2, 3]);
    expect(remapPerAnchor([10, 11, 12, 13], anchorSources!, 1)).toEqual([10, 11, 11, 12, 13]);
  });

  it('numbers sources the way countPathAnchors does, past a folded closing curve', () => {
    const p = pathFromD('M 0 0 L 100 0 L 100 100 C 50 120 0 50 0 0 Z');
    const { anchorSources } = resolveCornersWithSources(withCorner(p, 1, { shape: 'bevel', radius: 10 }));
    expect([...anchorSources!]).toEqual([0, 1, 1, 2, 3]);
  });

  it('reports no sources for a path the expansion leaves alone', () => {
    const p = square();
    expect(resolveCornersWithSources(p)).toEqual({ path: p, anchorSources: null });
  });
});

describe('the geometry readers see corners expanded', () => {
  const cut = (): PolygonPath => withCorner(square(), 1, { shape: 'bevel', radius: 20 });

  it('bounds the expanded geometry', () => {
    const p = withAll(square(), { shape: 'scoop', radius: 10 });
    expect(boundsOfPath(p)).toEqual(boundsOfPath(resolveCorners(p)));
  });

  it('hit-tests the cut-away corner as outside', () => {
    expect(pathContainsPoint(square(), 98, 2)).toBe(true);
    expect(pathContainsPoint(cut(), 98, 2)).toBe(false);
    expect(pathContainsPoint(cut(), 50, 50)).toBe(true);
  });

  it('measures the area of the expanded outline', () => {
    expect(Math.abs(pathSignedArea(cut()))).toBeCloseTo(100 * 100 - (20 * 20) / 2, 6);
  });

  it('tessellates the expanded outline', () => {
    const v = tessellate(cut()).vertices;
    const pts: string[] = [];
    for (let i = 0; i < v.length; i += 2) pts.push(`${v[i]},${v[i + 1]}`);
    expect(pts).toContain('80,0');
    expect(pts).not.toContain('100,0');
  });
});

describe('cornerFrames', () => {
  it('reports the bisector into the cut and the room each corner has', () => {
    const p = withCorner(square(), 0, { shape: 'round', radius: 30 });
    const f = cornerFrameAt(p, 1)!;
    expect(f.x).toBe(100);
    expect(f.y).toBe(0);
    expect(f.bisector.x).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(f.bisector.y).toBeCloseTo(Math.SQRT1_2, 6);
    expect(f.halfAngle).toBeCloseTo(Math.PI / 4, 6);
    expect(f.trim).toBe(0);
    // Anchor 0 keeps 30 of the top edge, so 70 is left for anchor 1.
    expect(f.maxTrim).toBeCloseTo(70, 6);
    expect(cornerFrames(p)).toHaveLength(4);
  });

  it('leaves a corner the room a neighbor clamped by its other edge does not take', () => {
    const p = withCorner(pathFromD('M 0 0 L 0 10 L 100 10 L 100 110') as PolygonPath, 1, { shape: 'bevel', radius: 80 });
    expect(cornerFrameAt(p, 1)?.trim).toBeCloseTo(10, 9);
    expect(cornerFrameAt(p, 2)?.maxTrim).toBeCloseTo(90, 9);
    const cut = withCorner(p, 2, { shape: 'bevel', radius: 50 });
    expect(cornerFrameAt(cut, 2)?.trim).toBeCloseTo(50, 9);
    expect(cornerFrameAt(cut, 1)?.trim).toBeCloseTo(10, 9);
  });


});

describe('corners through the anchor model', () => {
  it('ride on their anchors through an insert', () => {
    const p = withCorner(square(), 2, { shape: 'round', radius: 5 });
    const { anchors, closed } = pathToAnchors(p);
    expect(anchors[0][2].corner).toEqual({ shape: 'round', radius: 5 });
    anchors[0].splice(1, 0, { x: 50, y: 0 });
    const out = anchorsToPath(anchors, closed, p);
    expect(out.corners).toEqual([null, null, null, { shape: 'round', radius: 5 }]);
  });

  it('are dropped when no anchor keeps one', () => {
    const p = withCorner(square(), 2, { shape: 'round', radius: 5 });
    const { anchors, closed } = pathToAnchors(p);
    anchors[0].splice(2, 1);
    expect(anchorsToPath(anchors, closed, p).corners).toBeUndefined();
  });
});

describe('corner shapes in a path', () => {
  it.each(CORNER_KEYWORDS)('expands %s as the superellipse of its parameter', (w) => {
    const k = cornerShapeK(w);
    if (!Number.isFinite(k)) return;
    const byWord = resolveCorners(withCorner(square(), 1, { shape: w, radius: 20 }));
    const byK = resolveCorners(withCorner(square(), 1, { shape: k, radius: 20 }));
    expect([...byWord.coords]).toEqual([...byK.coords]);
    expect([...byWord.commands]).toEqual([...byK.commands]);
  });

  it('draws square as the sharp corner and notch as a right angle cut inward', () => {
    const sq = resolveCorners(withCorner(square(), 1, { shape: 'square', radius: 20 }));
    expect(points(sq)).toContainEqual([100, 0]);
    expect(boundsOfPath(sq)).toEqual(boundsOfPath(square()));
    const notch = points(resolveCorners(withCorner(square(), 1, { shape: 'notch', radius: 20 })));
    expect(notch).toEqual([[0, 0], [80, 0], [80, 20], [100, 20], [100, 100], [0, 100]]);
  });

  it('takes a numeric parameter between the keywords', () => {
    const half = resolveCorners(withCorner(square(), 1, { shape: 0.5, radius: 20 }));
    const area = (p: PolygonPath) => Math.abs(signedArea(points(p)));
    const round = resolveCorners(withCorner(square(), 1, { shape: 'round', radius: 20 }));
    const bevel = resolveCorners(withCorner(square(), 1, { shape: 'bevel', radius: 20 }));
    expect(area(half)).toBeGreaterThan(area(bevel));
    expect(area(half)).toBeLessThan(area(round) + 1);
  });
});

/** Shoelace area of the polyline through the path's points: enough to order
 *  the shapes, whose curves bulge the same way. */
function signedArea(pts: number[][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

it('rounds the sharp seam of a closed loop of one cubic, its two setbacks sharing the segment', () => {
  const loop = pathFromD('M0 0 C100 0 0 100 0 0 Z');
  const cut = withCorner(loop, 0, { shape: 'round', radius: 10 });
  const frame = cornerFrameAt(cut, 0)!;
  expect(frame.trim).toBe(10);
  expect(frame.halfAngle).toBeCloseTo(Math.PI / 4, 6);
  const [corner] = cornerCuts(cut);
  expect(corner.start.x).toBeCloseTo(0, 0);
  expect(corner.start.y).toBeGreaterThan(9);
  expect(corner.end.x).toBeGreaterThan(9);
  expect([loop, cut].map((p) => pathContainsPoint(p, 1, 1))).toEqual([true, false]);
  const deep = cornerFrameAt(withCorner(loop, 0, { shape: 'round', radius: 1000 }), 0)!;
  expect(deep.trim).toBeCloseTo(frame.maxTrim, 9);
});

it('gives back the bare path, with no anchors to remap, where no spec can be cut', () => {
  for (const d of ['M0 0 L20 0', 'M0 0 Q10 10 20 0']) {
    const path = pathFromD(d);
    const { path: drawn, anchorSources } = resolveCornersWithSources(withCorner(path, 1, { shape: 'round', radius: 5 }));
    expect(anchorSources).toBeNull();
    expect(drawn).toEqual(path);
  }
});
