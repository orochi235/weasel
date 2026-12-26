import { describe, expect, test } from 'vitest';
import { pathFromD } from '../paths/pathFromD';
import { arcShape } from './arc';
import { ellipseShape } from './ellipse';
import { pathShape } from './path';
import { trackShapeD } from './pathData';
import { trackRun } from './run';
import type { TrackShape } from './shape';
import { shiftTrack } from './shift';
import { trackSlice } from './slice';

describe('a built track cannot be edited through what it hands out', () => {
  test("writing to an arc's or an ellipse's spec fails, and what is drawn stays", () => {
    const arc = arcShape({ center: { x: 0, y: 0 }, radius: 100, start: 0, end: 90 });
    const ellipse = ellipseShape({ center: { x: 0, y: 0 }, radiusX: 100, radiusY: 50, start: 0, end: 90 });
    for (const [shape, spec] of [[arc, arc.arc], [ellipse, ellipse.ellipse]] as const) {
      const drawn = trackShapeD(shape);
      expect(() => { (spec as { direction?: string }).direction = 'ccw'; }).toThrow(TypeError);
      expect(() => { (spec.center as { x: number }).x = 50; }).toThrow(TypeError);
      expect(trackShapeD(shape)).toBe(drawn);
    }
  });

  const path = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
  const shapes: [string, TrackShape, number][] = [
    ['a path', path, 0.5],
    ['its slice', trackSlice(path, 0.25, 0.75), 0.5],
    ['its run', trackRun(path, 0, 1, { side: 'path' }), 0.5],
    ['its shift', shiftTrack(path, 5)!, 0.5],
  ];
  test.each(shapes)('editing a lift station returned by %s changes neither later stations nor nearest', (_, shape, f) => {
    const lift = shape.lifts!.find((l) => Math.abs(l.f - f) < 1e-9)!;
    const first = shape.at(lift.f, { side: 'after' });
    const before = { ...first.point };
    const foot = shape.nearest(before);
    first.point.x += 1000;
    first.tangent.x = 7;
    first.normal.y = 7;
    const again = shape.at(lift.f, { side: 'after' });
    expect(again.point).toEqual(before);
    expect(shape.nearest(before)).toEqual(foot);
    expect(() => { (lift.after.point as { x: number }).x = 1; }).toThrow(TypeError);
    expect(Object.isFrozen(shape.lifts)).toBe(true);
  });
});
