import { describe, it, expect } from 'vitest';
import { snipPathByPolyline } from './splitBySegment';
import { PathBuilder, rectPath } from '../paths/builder';
import type { PolygonPath } from '../path';

const P = (x: number, y: number) => ({ x, y });

describe('snipPathByPolyline at repeated crossings', () => {
  it('opens a rectangle once where the cut crosses each side twice at one point', () => {
    const pieces = snipPathByPolyline(rectPath(0, 0, 10, 10), [P(-1, 5), P(11, 5), P(-1, 5)])!;
    expect(pieces).toHaveLength(2);
  });

  it('opens a rectangle once where two passes cross its left edge at one point', () => {
    const pieces = snipPathByPolyline(rectPath(0, 0, 10, 10), [P(-2, 5), P(3, 5), P(-3, 5)])!;
    expect(pieces).toHaveLength(1);
  });

  it('splits a stroke crossing in its interior where it revisits its start point', () => {
    const p = new PathBuilder().moveTo(0, 0).lineTo(2, 2).lineTo(-2, 2).lineTo(-2, -2).lineTo(2, 2).build();
    const pieces = snipPathByPolyline(p, [P(0, -0.5), P(0, 0.5)])!;
    expect(pieces).toHaveLength(2);
  });
});
