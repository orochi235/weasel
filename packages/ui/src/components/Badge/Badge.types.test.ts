import { describe, expect, it } from 'vitest';
import type { BadgeProps } from './Badge';
import type { BadgeBase } from './bases';
import type { BadgeShape } from './types';

// Checked by the typecheck: each `@ts-expect-error` fails it when the line it covers starts to typecheck.

// Typed as the whole union, whatever they hold.
const anyShape = 'pill' as BadgeShape;
const anyBase = 'rounded-rect' as BadgeBase;

const accepted: BadgeProps[] = [
  { children: 'a' },
  { children: 'a', shape: 'pill' },
  { children: 'a', shape: 'ribbon', shapeParams: { left: 'outward', right: 'inward' } },
  { children: 'a', base: 'chamfered-rect', baseParams: { chamfer: 8 } },
  { children: 'a', shape: 'receipt', shapeParams: { teeth: 6 }, base: 'rounded-rect', baseParams: { erosion: 0.5 } },
  // A shape or base held as the whole union, with no params, and both at once.
  { children: 'a', shape: anyShape },
  { children: 'a', base: anyBase },
  { children: 'a', shape: anyShape, base: anyBase },
];

const rejected: BadgeProps[] = [
  // @ts-expect-error a shape's params with no shape: the badge would draw a pill and drop them
  { children: 'a', shapeParams: { teeth: 6 } },
  // @ts-expect-error ribbon's params with no shape
  { children: 'a', shapeParams: { left: 'outward', right: 'inward' } },
  // @ts-expect-error another base's params: rounded-rect has no chamfer
  { children: 'a', base: 'rounded-rect', baseParams: { chamfer: 8 } },
  // @ts-expect-error base params with no base
  { children: 'a', baseParams: { chamfer: 8 } },
  // @ts-expect-error params with a shape held as the whole union, which may not take them
  { children: 'a', shape: anyShape, shapeParams: { teeth: 6 } },
];

describe('BadgeProps', () => {
  it('is checked by the typecheck', () => {
    expect(accepted.length + rejected.length).toBeGreaterThan(0);
  });
});
