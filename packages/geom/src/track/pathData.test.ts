import { describe, expect, test } from 'vitest';
import { arcShape } from './arc';
import { ellipseShape } from './ellipse';
import { trackShapeD } from './pathData';
import { lineShape } from './shape';
import { pathShape } from './path';
import { pathFromD } from '../paths/pathFromD';

const C = { x: 0, y: 0 };

describe('trackShapeD', () => {
  test('a line is one segment', () => {
    expect(trackShapeD(lineShape({ x: 0, y: 12 }, { x: 200, y: 12 }))).toBe('M 0 12 L 200 12');
  });
  test('a clockwise quarter is one small arc, sweep flag 1', () => {
    expect(trackShapeD(arcShape({ center: C, radius: 100, start: 0, end: 90 }))).toBe('M 0 -100 A 100 100 0 0 1 100 0');
  });
  test('over half a turn sets the large-arc flag, and counterclockwise clears the sweep flag', () => {
    expect(trackShapeD(arcShape({ center: C, radius: 100, start: 0, end: 90, direction: 'ccw' }))).toBe('M 0 -100 A 100 100 0 1 0 100 0');
  });
  test('a stretch of an arc draws only that stretch', () => {
    expect(trackShapeD(arcShape({ center: C, radius: 100, start: 0, end: 180 }), 0, 0.5)).toBe('M 0 -100 A 100 100 0 0 1 100 0');
  });
  test('a whole circle is two half arcs', () => {
    expect(trackShapeD(arcShape({ center: C, radius: 10, start: 0, end: 0 }))).toBe('M 0 -10 A 10 10 0 0 1 0 10 A 10 10 0 0 1 0 -10');
  });
  test('a shape of unknown kind is sampled into a polyline', () => {
    const d = trackShapeD({ ...lineShape({ x: 0, y: 0 }, { x: 64, y: 0 }), kind: 'path' });
    expect(d.startsWith('M 0 0 L 1 0 L 2 0')).toBe(true);
    expect(d.endsWith('L 64 0')).toBe(true);
  });
  test('ends past 0 or 1 draw as the ends they clamp to', () => {
    const quarter = arcShape({ center: C, radius: 100, start: 0, end: 90 });
    expect(trackShapeD(quarter, -2, 1)).toBe(trackShapeD(quarter));
    const ring = ellipseShape({ center: C, radiusX: 100, radiusY: 50, start: 0, end: 0 });
    expect(trackShapeD(ring, -0.5, 0.5)).toBe(trackShapeD(ring, 0, 0.5));
  });
  test("a stretch of a path of two subpaths lifts the pen between them, either way round", () => {
    const strokes = pathShape(pathFromD('M 0 0 L 100 0 M 0 50 L 100 50'))!;
    const forward = trackShapeD(strokes, 0, 0.8);
    expect(forward).toContain('L 100 0 M 0 50');
    expect(forward.endsWith('L 60 50')).toBe(true);
    const back = trackShapeD(strokes, 1, 0);
    expect(back.startsWith('M 100 50')).toBe(true);
    expect(back).toContain('L 0 50 M 100 0');
    expect(back.endsWith('L 0 0')).toBe(true);
  });
});

test('a partial stretch of a path passes through its corners, wherever they fall between samples', () => {
  // 31 right then 69 down: the corner at 0.31 lies between two of the 64 samples over 0..0.8.
  const d = trackShapeD(pathShape(pathFromD('M0 0 H31 V69'))!, 0, 0.8);
  expect(d).toContain('L 31 0');
  expect(d).toMatch(/L 31 49(\s|$)/);
  // Read the other way it still turns there.
  expect(trackShapeD(pathShape(pathFromD('M0 0 H31 V69'))!, 0.8, 0)).toContain('L 31 0');
});

describe('trackShapeD at a pen lift', () => {
  const strokes = pathShape(pathFromD('M0 0 H10 M100 0 H190'))!;

  test('a stretch ending exactly on a lift ends on its side of it, either way round', () => {
    const back = trackShapeD(strokes, 0.8, 0.1);
    expect(back.endsWith('L 100 0')).toBe(true);
    expect(back).not.toMatch(/(^|[^\d.])10 0/);
    const forward = trackShapeD(strokes, 0, 0.1);
    expect(forward.endsWith('L 10 0')).toBe(true);
    expect(forward).not.toContain('100 0');
  });

  test('a stretch starting exactly on a lift starts on its side of it, either way round', () => {
    const forward = trackShapeD(strokes, 0.1, 0.8);
    expect(forward.startsWith('M 100 0')).toBe(true);
    expect(forward).not.toMatch(/(^|[^\d.])10 0/);
    const back = trackShapeD(strokes, 0.1, 0);
    expect(back.startsWith('M 10 0')).toBe(true);
    expect(back).not.toContain('100 0');
  });

  test('an empty stretch on a lift is one station, with nothing drawn across the lift', () => {
    const two = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
    expect(trackShapeD(two, 0.5, 0.5)).toBe('M 100 0');
  });
});

test.each([
  ['a circle', arcShape({ center: C, radius: 10, start: 0, end: 0 })],
  ['an ellipse', ellipseShape({ center: C, radiusX: 10, radiusY: 6, start: 0, end: 0 })],
] as const)('nearly the whole of %s is drawn as two arcs through its middle, either way round', (_, shape) => {
  for (const [from, to] of [[0, 0.9999999], [0.9999999, 0]] as const) {
    const d = trackShapeD(shape, from, to);
    expect(d.match(/A /g)).toHaveLength(2);
    const mid = shape.at(0.5 * 0.9999999).point;
    expect(d).toContain(` ${Number(mid.x.toFixed(4))} ${Number(mid.y.toFixed(4))}`);
  }
});

test('a turn of 270 degrees is still one arc', () => {
  expect(trackShapeD(arcShape({ center: C, radius: 100, start: 0, end: 270 })).match(/A /g)).toHaveLength(1);
});
