import { pathFromD } from '@weasel-js/geom';
import { describe, it, expect } from 'vitest';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { scenePointQuery } from './scenePointQuery';

const node = { id: 'n', kind: 'node', data: {} } as never;
const pose = { x: 0, y: 0, width: 10, height: 10 };
const queryAt = (x: number, y: number) => scenePointQuery(AUTO_POSE_DESCRIPTOR, false, 4)(x, y, { x: 1, y: 1 });

describe('scenePointQuery in a copy', () => {
  it('measures the grab band on screen along each axis of a stretched copy', () => {
    // The copy is drawn 4 times wider: world x 0..40, y 0..10. A point 3 px under it is inside the 4 px band.
    const inCopy = queryAt(20, 13).inCopy!([0.25, 0, 0, 1, 0, 0]);
    expect(inCopy!.hits(node, pose as never, undefined, undefined, undefined as never)).toBe(true);
  });

  it('keeps the band on screen along the stretched axis too', () => {
    // 5 px right of the drawn copy's edge at x 40 is past the band.
    const inCopy = queryAt(45, 5).inCopy!([0.25, 0, 0, 1, 0, 0]);
    expect(inCopy!.hits(node, pose as never, undefined, undefined, undefined as never)).toBe(false);
  });

  it('measures the band on screen across a sheared copy\'s slanted edge', () => {
    // Drawn sheared, x' = x + y: the right edge runs from (10, 0) to (20, 10). Points 3 and 5 px off its middle.
    const unshear = [1, 0, -1, 1, 0, 0] as const;
    const off = (px: number) => queryAt(15 + px / Math.SQRT2, 5 - px / Math.SQRT2).inCopy!(unshear);
    expect(off(3)!.hits(node, pose as never, undefined, undefined, undefined as never)).toBe(true);
    expect(off(5)!.hits(node, pose as never, undefined, undefined, undefined as never)).toBe(false);
  });

  it('skips a copy collapsed to a line', () => {
    expect(queryAt(5, 5).inCopy!([0, 0, 0, 1, 0, 0])).toBeUndefined();
  });
});

it('picks the pose rectangle of a path outside its contour', () => {
  const triangle = pathFromD('M0 0 L100 0 L0 100 Z');
  const point = scenePointQuery(AUTO_POSE_DESCRIPTOR, false, 0)(80, 80, { x: 1, y: 1 });
  expect(point.hits(node, triangle, undefined, undefined, undefined as never)).toBe(true);
});
