import { HOME_VIEW } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { expect, it } from 'vitest';
import { zoomWithin } from './zoomWithin';

const LIMITS = { min: 0.25, max: 4 };
const AT = { x: 80, y: 160 };
const scaled = (s: number): View => ({ ...HOME_VIEW, scale: { x: s, y: s } });

it('never enlarges a view fitted below the minimum on Zoom out', () => {
  const fitted = scaled(0.21);
  expect(zoomWithin(fitted, AT, 0.8, LIMITS)).toBe(fitted);
  expect(zoomWithin(fitted, AT, 1.25, LIMITS).scale.x).toBeCloseTo(0.2625);
});

it('never shrinks a view past the maximum on Zoom in', () => {
  const past = scaled(5);
  expect(zoomWithin(past, AT, 1.25, LIMITS)).toBe(past);
  expect(zoomWithin(past, AT, 0.8, LIMITS).scale.x).toBeCloseTo(4);
});

it('clamps a zoom that crosses a limit from inside', () => {
  expect(zoomWithin(scaled(0.3), AT, 0.8, LIMITS).scale.x).toBeCloseTo(0.25);
});
