import { expect, it } from 'vitest';
import type { DerivedDep, RectPose } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
import { linkPath, linkPose } from './link';

const end = (pose: RectPose) => ({ node: {}, pose }) as unknown as DerivedDep<RectPose>;

/** The two points a link's line runs between, or `null` when it draws none. */
function line(a: RectPose, b: RectPose): [number, number][] | null {
  const path = linkPath(null, [end(a), end(b)]) as (Path & { coords: Float32Array }) | null;
  if (!path) return null;
  const [ax, ay, bx, by] = path.coords;
  return [[ax!, ay!], [bx!, by!]];
}

it('links a box with no height to a box level with it, as one a unit off the axis', () => {
  const flat: RectPose = { x: 0, y: 50, width: 100, height: 0 };
  expect(line(flat, { x: 300, y: 0, width: 100, height: 100 })).not.toBeNull();
  expect(line(flat, { x: 300, y: 1, width: 100, height: 100 })).not.toBeNull();
  const thin: RectPose = { x: 50, y: 0, width: 0, height: 100 };
  expect(line(thin, { x: 0, y: 300, width: 100, height: 100 })).not.toBeNull();
});

it('ends a link on the outline a box is drawn with, its transform included', () => {
  // Drawn twice as wide about its center: from -50 to 150.
  const wide: RectPose = { x: 0, y: 0, width: 100, height: 40, transform: [2, 0, 0, 1] } as RectPose;
  const points = line(wide, { x: 900, y: 0, width: 100, height: 40 })!;
  expect(points[0]![0]).toBeCloseTo(150);
  expect(points[0]![1]).toBeCloseTo(20);
  // A box past where the unstretched box ends, but inside where it is drawn, overlaps it: no line.
  expect(line(wide, { x: 120, y: 0, width: 100, height: 40 })).toBeNull();
});

it('keeps a link between touching boxes at a zero-size pose between them, not at the corner', () => {
  const a: RectPose = { x: 100, y: 100, width: 100, height: 100 };
  const b: RectPose = { x: 150, y: 100, width: 100, height: 100 };
  expect(linkPose(null, [end(a), end(b)])).toEqual({ x: 175, y: 150, width: 0, height: 0 });
  expect(linkPose(null, [end(a), undefined])).toBeNull();
});
