import { expect, it } from 'vitest';
import type { DerivedDep, RectPose } from '@weasel-js/core';
import { linkPath, linkPose } from './link';

/** A 120 by 80 box centered at (x, 0), as the scene hands a link its end. */
const boxAt = (x: number, rotation = 0) => (
  { pose: { x: x - 60, y: -40, width: 120, height: 80, rotation } } as unknown as DerivedDep<RectPose>
);

it.each([
  ['overlapping, each center outside the other', 90],
  ['touching', 120],
  ['on one spot', 0],
])('draws no link between boxes %s', (_, apart) => {
  expect(linkPath(null, [boxAt(0), boxAt(apart)])).toBeNull();
  expect(linkPose(null, [boxAt(0), boxAt(apart)])).toBeNull();
});

it('runs a link across the gap between two boxes, to a turned box\'s own edge', () => {
  expect(linkPath(null, [boxAt(0), boxAt(130)])).not.toBeNull();
  expect(linkPose(null, [boxAt(0), boxAt(130)])).toEqual({ x: 60, y: 0, width: 10, height: 0 });
  // Turned a quarter, a box reaches 40 toward the other, so the gap is there at 110 apart and gone at 100.
  const turned = linkPose(null, [boxAt(0), boxAt(110, Math.PI / 2)])!;
  expect(turned.x).toBeCloseTo(60);
  expect(turned.width).toBeCloseTo(10);
  expect(linkPose(null, [boxAt(0), boxAt(95, Math.PI / 2)])).toBeNull();
});
