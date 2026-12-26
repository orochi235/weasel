import { expect, it } from 'vitest';
import { lerpPoint } from '@weasel-js/geom';
import { cutPolygon } from './cut';

const square = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }].map((at) => ({ at, edge: true }));

it('cuts a polygon in two, and marks the edge the cut made on each side', () => {
  const { over, under } = cutPolygon(square, (p) => p.y - 1, lerpPoint);
  expect(over).toEqual([
    { at: { x: 2, y: 1 }, edge: true }, { at: { x: 2, y: 2 }, edge: true },
    { at: { x: 0, y: 2 }, edge: true }, { at: { x: 0, y: 1 }, edge: false },
  ]);
  expect(under).toEqual([
    { at: { x: 0, y: 0 }, edge: true }, { at: { x: 2, y: 0 }, edge: true },
    { at: { x: 2, y: 1 }, edge: false }, { at: { x: 0, y: 1 }, edge: true },
  ]);
});

it('leaves a polygon standing on the plane whole, its lowest edge included', () => {
  expect(cutPolygon(square, (p) => p.y + 1e-9, lerpPoint)).toEqual({ over: square, under: [] });
});

it('marks the cut from corner to corner', () => {
  const { over, under } = cutPolygon(square, (p) => p.x - p.y, lerpPoint);
  expect(over.map((c) => c.edge)).toEqual([true, true, false]);
  expect(under.map((c) => c.edge)).toEqual([false, true, true]);
});

it('gives a polygon lying in the plane to the side at or above it alone', () => {
  expect(cutPolygon(square, () => 0, lerpPoint)).toEqual({ over: square, under: [] });
  expect(cutPolygon(square, () => 1e-9, lerpPoint)).toEqual({ over: square, under: [] });
});

it('leaves a polygon touching the plane from below whole on the side under it', () => {
  expect(cutPolygon(square, (p) => p.y - 2, lerpPoint)).toEqual({ over: [], under: square });
});
