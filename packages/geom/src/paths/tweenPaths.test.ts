import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { polygonFromPoints, rectPath } from './builder';
import { boundsOfPath } from './bounds';
import { pathToCubicContours } from './cubicContours';
import { tweenPaths, prepareTween } from './tweenPaths';
import { pathFromD } from './pathFromD';
import { pathToD } from './pathToD';

const anchors = (p: PolygonPath) => pathToCubicContours(p).map((c) => c.segs.map((s) => [s.c[0], s.c[1]]));

describe('tweenPaths', () => {
  it('is the first shape at 0 and the second at 1', () => {
    const a = rectPath(0, 0, 10, 10);
    const b = rectPath(100, 0, 20, 20);
    expect(boundsOfPath(tweenPaths(a, b, 0))).toMatchObject({ x: 0, y: 0, width: 10, height: 10 });
    expect(boundsOfPath(tweenPaths(a, b, 1))).toMatchObject({ x: 100, y: 0, width: 20, height: 20 });
  });

  it('interpolates the matched anchors halfway', () => {
    const mid = tweenPaths(rectPath(0, 0, 10, 10), rectPath(100, 0, 30, 30), 0.5);
    expect(boundsOfPath(mid)).toMatchObject({ x: 50, y: 0, width: 20, height: 20 });
    // Straight on both sides stays straight: no C command.
    expect(Array.from(mid.commands)).not.toContain(2);
  });

  it('splits the shape with fewer anchors until the counts agree', () => {
    const tri = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }]);
    const square = rectPath(0, 0, 10, 10);
    const tween = prepareTween(tri, square);
    expect(tween.segmentCounts).toEqual([4]);
    // At t = 0 the triangle keeps its outline, the extra anchor on an edge.
    expect(boundsOfPath(tween.at(0))).toMatchObject({ x: 0, y: 0, width: 10, height: 10 });
  });

  it('splits a few segments to match a contour of hundreds of thousands', () => {
    const n = 200_000;
    const ring = polygonFromPoints(Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n;
      return { x: 50 + 50 * Math.cos(a), y: 50 + 50 * Math.sin(a) };
    }));
    const tween = prepareTween(rectPath(0, 0, 100, 100), ring, { autoAlign: false });
    expect(tween.segmentCounts).toEqual([n]);
    expect(boundsOfPath(tween.at(0))).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('picks the start point that keeps matched anchors closest', () => {
    const a = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
    // The same square drawn from the opposite corner, far away.
    const b = polygonFromPoints([{ x: 110, y: 10 }, { x: 100, y: 10 }, { x: 100, y: 0 }, { x: 110, y: 0 }]);
    expect(boundsOfPath(tweenPaths(a, b, 0.5))).toMatchObject({ width: 10, height: 10 });
    expect(boundsOfPath(tweenPaths(a, b, 0.5, { autoAlign: false })).width).toBeLessThan(10);
  });

  it('turns the start point further with startOffset', () => {
    const square = rectPath(0, 0, 10, 10);
    expect(anchors(tweenPaths(square, square, 1))[0]![0]).toEqual([0, 0]);
    expect(anchors(tweenPaths(square, square, 1, { startOffset: 1 }))[0]![0]).toEqual([10, 0]);
  });

  it('grows a contour the other shape lacks out of a point', () => {
    const ring = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
    const two: PolygonPath = {
      ...ring,
      commands: new Uint8Array([...ring.commands, ...ring.commands]),
      coords: new Float32Array([...ring.coords, ...ring.coords.map((v) => v + 20)]),
    };
    const moves = (p: PolygonPath) => Array.from(p.commands).filter((c) => c === 0).length;
    expect(moves(tweenPaths(ring, two, 0))).toBe(1);
    expect(moves(tweenPaths(ring, two, 0.5))).toBe(2);
    expect(boundsOfPath(tweenPaths(ring, two, 1))).toMatchObject({ width: 30, height: 30 });
    expect(moves(tweenPaths(two, ring, 1))).toBe(1);
  });

  it('grows the seam of an open contour tweened into a closed one, with no jump at the middle', () => {
    const tween = prepareTween(pathFromD('M0 0 L100 0'), pathFromD('M0 0 L100 0 L50 80 Z'), { autoAlign: false });
    expect(pathToD(tween.at(0.49))).not.toMatch(/Z$/);
    expect(pathToD(tween.at(0.51))).not.toMatch(/Z$/);
    const before = anchors(tween.at(0.5 - 1e-6)).flat(2);
    const after = anchors(tween.at(0.5 + 1e-6)).flat(2);
    expect(after).toEqual(before.map((v) => expect.closeTo(v, 3)));
    expect(pathToD(tween.at(1))).toMatch(/Z$/);
  });

  it('keeps each shape\'s own closing at its end of a tween between a closed contour and an open one', () => {
    const closed = pathFromD('M0 0 L10 0 L10 10 L0 10 Z');
    const open = pathFromD('M0 0 L10 0 L10 10 L0 10');
    const tween = prepareTween(closed, open);
    expect(pathToD(tween.at(0))).toMatch(/Z$/);
    expect(pathToD(tween.at(1))).not.toMatch(/Z$/);
  });
});

describe('tweenPaths with near-equal segments', () => {
  it('changes steadily as a turned box is stretched, whichever side float rounding leaves longer', () => {
    const star = pathFromD('M120 90 L138 136 L188 140 L150 172 L162 222 L120 194 L78 222 L90 172 L52 140 L102 136 Z') as PolygonPath;
    // A 100 × 140 box turned 45° and skewed a little more each step, as a resize of it leaves it.
    const box = (k: number) => {
      const at = (x: number, y: number) => {
        const sx = x + k * y;
        return { x: 490 + (sx - y) * Math.SQRT1_2, y: 180 + (sx + y) * Math.SQRT1_2 };
      };
      return polygonFromPoints([at(-50, -70), at(50, -70), at(50, 70), at(-50, 70)]);
    };
    const lefts = Array.from({ length: 40 }, (_, i) => boundsOfPath(tweenPaths(star, box(0.002 * i), 1 / 3)).x);
    for (let i = 1; i < lefts.length; i++) expect(Math.abs(lefts[i]! - lefts[i - 1]!)).toBeLessThan(1);
  });
});

describe('tweenPaths matching', () => {
  const area = (pts: number[][]) => pts.reduce((sum, [x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length]!;
    return sum + x! * ny! - nx! * y!;
  }, 0) / 2;

  it('turns the whole second shape one way, so a hole stays a hole at the end', () => {
    // a: both squares clockwise. b: the inner one counterclockwise, a hole under nonzero.
    const a = pathFromD('M0 0 L100 0 L100 100 L0 100 Z M40 40 L60 40 L60 60 L40 60 Z') as PolygonPath;
    const b = pathFromD('M0 0 L100 0 L100 100 L0 100 Z M40 40 L40 60 L60 60 L60 40 Z') as PolygonPath;
    const [outer, inner] = anchors(tweenPaths(a, b, 1));
    expect(Math.sign(area(outer!))).toBe(Math.sign(area(anchors(b)[0]!)));
    expect(Math.sign(area(inner!))).toBe(Math.sign(area(anchors(b)[1]!)));
  });

  it('grows an open line it has nothing to match from the line\'s middle', () => {
    const empty: PolygonPath = { kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero' };
    const line = pathFromD('M0 0 L100 0');
    const mid = pathToCubicContours(tweenPaths(empty, line, 0.5))[0]!.segs[0]!.c;
    expect([mid[0], mid[1], mid[6], mid[7]]).toEqual([25, 0, 75, 0]);
  });

  it('turns a closed second shape by startOffset when the first is open', () => {
    const open = pathFromD('M0 0 L10 0 L10 10 L0 10');
    const triangle = pathFromD('M0 0 L10 0 L5 10 Z');
    expect(anchors(tweenPaths(open, triangle, 1, { autoAlign: false, startOffset: 1 }))[0]![0]).toEqual([10, 0]);
  });
});


it('retains drawn dots at both tween endpoints', () => {
  const a = pathFromD('M5 5 L5 5 M10 10 L20 10');
  const b = pathFromD('M7 7 L7 7 M12 12 L22 12');
  const tween = prepareTween(a, b);
  expect(pathToD(tween.at(0))).toBe(pathToD(a));
  expect(pathToD(tween.at(1))).toBe(pathToD(b));
});

it('keeps short strokes when interpolating a path in its source frame', () => {
  const path = {
    ...pathFromD('M0 0 H1 M2 10 H3'),
    coords: new Float32Array([0, 0, 0.01, 0, 999900, 10, 1000000, 10]),
  };
  expect(tweenPaths(path, path, 0.5).coords).toEqual(path.coords);
});
