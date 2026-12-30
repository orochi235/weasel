import { describe, expect, it } from 'vitest';
import { polygonFromPoints, type PolygonPath } from '@weasel-js/geom';
import { anchorDataPatch } from './anchorData';

const before = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]) as PolygonPath;
const after = polygonFromPoints([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]) as PolygonPath;
// An anchor inserted halfway between anchors 0 and 1.
const origins = [{ a: 0, b: 0, t: 0 }, { a: 0, b: 1, t: 0.5 }, { a: 1, b: 1, t: 0 }, { a: 2, b: 2, t: 0 }];
const widthsAfter = (vertexWidths: unknown[]) =>
  (anchorDataPatch({ stroke: { width: 4, vertexWidths } }, before, after, origins).stroke as { vertexWidths: unknown[] })
    .vertexWidths;

describe('anchorDataPatch on stroke widths', () => {
  it('leaves an anchor made between two unset widths unset, so it follows the stroke width', () => {
    expect(widthsAfter([Number.NaN, Number.NaN, 6])).toEqual([Number.NaN, Number.NaN, Number.NaN, 6]);
  });

  it('leaves unset the side neither end sets, and blends the rest against the stroke width', () => {
    expect(widthsAfter([{ left: Number.NaN, right: 3 }, { left: Number.NaN, right: 1 }, 6])[1])
      .toEqual({ left: Number.NaN, right: 2 });
    expect(widthsAfter([8, Number.NaN, 6])[1]).toBe(6);
  });

  it('blends against width 1 when the stroke sets no width, as the stroke draws an unset entry', () => {
    const patch = anchorDataPatch({ stroke: { vertexWidths: [5, Number.NaN, 6] } }, before, after, origins);
    expect((patch.stroke as { vertexWidths: unknown[] }).vertexWidths[1]).toBe(3);
  });
});

it('carries missing colors as unset and blends with the plain paint', () => {
  const vertexColors = [0.25, 0.5, 0.75, 1, 0.5];
  const unset = Array<number>(4).fill(Number.NaN);
  const data = { vertexColors, stroke: { vertexColors } };
  const patch = anchorDataPatch(data, before, after, origins);
  const expected = [0.25, 0.5, 0.75, 1, 0.625, 0.75, 0.875, 1, ...unset, ...unset];
  expect(patch.vertexColors).toEqual(expected);
  expect(patch.stroke).toEqual({ vertexColors: expected });
});
