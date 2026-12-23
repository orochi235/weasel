import { describe, expect, it } from 'vitest';
import { polylineFromPoints, rectPath } from './builder';
import { measurePath } from './pathMeasure';
import { pathFromD } from './pathFromD';
import { pathLengthTable } from '../along/pathTable';
import { pointAtLength } from '../along/positions';

const elbow = polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);

describe('measurePath', () => {
  it('measures every segment, and knows a single closed contour', () => {
    expect(measurePath(elbow)!.length).toBe(200);
    expect(measurePath(elbow)!.closed).toBe(false);
    expect(measurePath(rectPath(0, 0, 10, 10))!.closed).toBe(true);
  });

  it('blends the heading across a corner when smooth', () => {
    const m = measurePath(elbow)!;
    expect(m.at(50).tangent).toEqual({ x: 1, y: 0 });
    const t = m.at(99.999, true).tangent;
    expect(t.x).toBeCloseTo(Math.SQRT1_2, 3);
    expect(t.y).toBeCloseTo(Math.SQRT1_2, 3);
    // An open path's ends keep their own heading.
    expect(m.at(0, true).tangent).toEqual({ x: 1, y: 0 });
  });

  it('finds the arc length nearest a point, the inverse of at()', () => {
    const m = measurePath(elbow)!;
    expect(m.nearest({ x: 30, y: -12 })).toMatchObject({ s: 30, distance: 12, point: { x: 30, y: 0 }, tangent: { x: 1, y: 0 } });
    expect(m.nearest({ x: 140, y: 150 })).toMatchObject({ s: 200, point: { x: 100, y: 100 } });
    const back = m.nearest(m.at(137).point);
    expect(back.s).toBeCloseTo(137, 9);
  });

  it('breaks a tie at a vertex toward the incoming segment, while at() reads the outgoing one', () => {
    const m = measurePath(elbow)!;
    expect(m.nearest({ x: 130, y: -30 })).toMatchObject({ s: 100, point: { x: 100, y: 0 }, tangent: { x: 1, y: 0 } });
    expect(m.at(100).tangent).toEqual({ x: 0, y: 1 });
  });

  it('smooths across a corner unless told to keep corners', () => {
    expect(measurePath(elbow)!.at(25, true).tangent.y).toBeGreaterThan(0);
    const kept = measurePath(elbow, { keepCorners: true })!;
    expect(kept.at(25, true).tangent).toEqual({ x: 1, y: 0 });
    expect(kept.at(175, true).tangent).toEqual({ x: 0, y: 1 });
  });

  it('answers a zero-length path at its point', () => {
    const m = measurePath(polylineFromPoints([{ x: 5, y: 5 }, { x: 5, y: 5 }]))!;
    expect(m.nearest({ x: 8, y: 9 })).toMatchObject({ s: 0, distance: 5, point: { x: 5, y: 5 } });
  });

  it('measures by exact arc length, so a fraction lands where a trim cuts', () => {
    const curved = {
      ...pathFromD('M0 0 L100 0 L100 100 L0 100 Z M200 0 C260 80 300 -40 360 40 Q400 90 420 40'),
      corners: [null, { shape: 'round' as const, radius: 20 }, null, null, null, null, null, null],
    };
    const table = pathLengthTable(curved);
    for (const tolerance of [0.5, 2]) {
      const m = measurePath(curved, { flattenTolerance: tolerance })!;
      expect(m.length).toBeCloseTo(table.total, 9);
      for (const f of [0.1, 0.25, 0.5, 0.8, 0.97]) {
        const { point } = pointAtLength(table, f * table.total);
        const at = m.at(f * m.length).point;
        expect(at.x).toBeCloseTo(point[0], 6);
        expect(at.y).toBeCloseTo(point[1], 6);
        const back = m.nearest(at);
        expect(back.s / m.length).toBeCloseTo(f, 3);
        expect(m.at(back.s).point).toEqual(back.point);
      }
    }
  });
});

describe('measurePath at a coarse flattening tolerance', () => {
  it('measures a curved loop by its length, not as a point', () => {
    const path = pathFromD('M0 0 C0 10 10 10 0 0 Z');
    const m = measurePath(path, { flattenTolerance: 100 })!;
    expect(m.length).toBeCloseTo(pathLengthTable(path).total, 9);
    expect(m.length).toBeGreaterThan(0);
    const half = m.at(m.length / 2).point;
    expect(Math.hypot(half.x, half.y)).toBeGreaterThan(1);
  });

  it('finds a point lying on the curve at no distance', () => {
    const m = measurePath(pathFromD('M0 0 Q0 20 10 0'), { flattenTolerance: 100 })!;
    const hit = m.nearest({ x: 2.5, y: 10 });
    expect(hit.distance).toBeLessThan(1e-6);
    expect(hit.point.x).toBeCloseTo(2.5, 6);
    expect(hit.point.y).toBeCloseTo(10, 6);
  });
});

describe('measurePath at a pen lift', () => {
  it('answers at the length where one run ends with that run\'s end, as the length table does', () => {
    const lifted = pathFromD('M0 0 H10 M100 0 H110');
    const at = measurePath(lifted)!.at(10).point;
    expect(at).toEqual({ x: 10, y: 0 });
    expect(Array.from(pointAtLength(pathLengthTable(lifted), 10).point.slice(0, 2))).toEqual([10, 0]);
  });
});

describe('measurePath vertices and breaks', () => {
  it('lists each vertex and a pen lift with both its sides', () => {
    const m = measurePath(pathFromD('M0 0 L50 0 M50 50 L100 50'))!;
    expect(m.vertices).toEqual([0, 50, 100]);
    expect(m.breaks).toEqual([{
      s: 50, lift: true,
      before: { point: { x: 50, y: 0 }, tangent: { x: 1, y: 0 } },
      after: { point: { x: 50, y: 50 }, tangent: { x: 1, y: 0 } },
    }]);
  });

  it('lists a kept corner with the heading either side', () => {
    const m = measurePath(elbow, { keepCorners: true })!;
    expect(m.breaks).toEqual([{
      s: 100, lift: false,
      before: { point: { x: 100, y: 0 }, tangent: { x: 1, y: 0 } },
      after: { point: { x: 100, y: 0 }, tangent: { x: 0, y: 1 } },
    }]);
    expect(measurePath(elbow)!.breaks).toEqual([]);
  });
});

it('measurePath answers points on a loop too small for the flattening to keep', () => {
  const path = pathFromD('M0 0 L100 0 L0 0 C0 .25 .25 .25 0 0 Z');
  const m = measurePath(path)!;
  const table = pathLengthTable(path);
  expect(m.length).toBe(table.total);
  expect(m.vertices.slice(0, 3)).toEqual([0, 100, 200]);
  expect(m.vertices[m.vertices.length - 1]).toBe(table.total);
  const s = (200 + table.total) / 2;
  const [x, y] = pointAtLength(table, s).point;
  expect(m.at(s).point).toEqual({ x, y });
  expect(m.nearest({ x: 50, y: 1 }).point).toEqual({ x: 50, y: 0 });
  expect(m.nearest({ x: 25, y: 0 }).s).toBeCloseTo(25, 9);
  expect(m.at(150).point).toEqual({ x: 50, y: 0 });
});

describe('measurePath over a loop whose flattened chord has no length', () => {
  const turning = { x: 0, y: 0.2 };
  it.each([
    ['alone before a line', 'M0 0 Q0 .4 0 0 L10 0', 0],
    ['in the middle of a path', 'M-10 0 L0 0 Q0 .4 0 0 L10 0', 10],
    ['at the end of a path', 'M-10 0 L0 0 Q0 .4 0 0', 10],
  ])('answers its turning point %s', (_name, d, before) => {
    const path = pathFromD(d);
    const m = measurePath(path)!;
    const total = pathLengthTable(path).total;
    const s = before + (d.endsWith('L10 0') ? total - 10 - before : total - before) / 2;
    const at = m.at(s).point;
    expect(at.x).toBeCloseTo(turning.x, 6);
    expect(at.y).toBeCloseTo(turning.y, 6);
    expect(m.nearest(turning).distance).toBeLessThan(1e-6);
  });
});

describe('measurePath keeping corners', () => {
  it('keeps a right angle on short straight edges, and no vertex inside a curve', () => {
    const m = measurePath(pathFromD('M0 0 L4 0 L4 4'), { keepCorners: true })!;
    expect(m.at(3, true).tangent).toEqual({ x: 1, y: 0 });
    expect(m.at(5, true).tangent).toEqual({ x: 0, y: 1 });
    expect(m.breaks.map(({ s, lift }) => ({ s, lift }))).toEqual([{ s: 4, lift: false }]);
    expect(measurePath(pathFromD('M0 0 C0 50 100 50 100 0 L200 0'), { keepCorners: true })!.breaks).toHaveLength(1);
  });
});

describe('measurePath nearest', () => {
  it.each([
    ['on another subpath', 'M0 0 Q5 0.4 10 0 M0 0.25 L10 0.25'],
    ['in the same run', 'M0 0 Q5 0.4 10 0 L10 0.25 L0 0.25'],
  ])('finds a curve whose chord loses to a line %s', (_name, d) => {
    const hit = measurePath(pathFromD(d), { flattenTolerance: 1 })!.nearest({ x: 5, y: 0.2 });
    expect(hit.distance).toBeLessThan(1e-6);
    expect(hit.point.x).toBeCloseTo(5, 6);
  });
});
