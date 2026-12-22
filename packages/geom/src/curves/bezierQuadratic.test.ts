import { describe, it, expect } from 'vitest';
import { bezierQuadratic } from './bezierQuadratic';
import type { SharedAnchor } from './types';

describe('bezierQuadratic', () => {
  it('toPath returns a polygon with M then Q commands', () => {
    const anchors: SharedAnchor[] = [
      { x: 0, y: 0, outHandle: { x: 30, y: -30 } },
      { x: 100, y: 0, inHandle: { x: 70, y: -30 } },
    ];
    const path = bezierQuadratic.toPath(anchors);
    expect(path.kind).toBe('polygon');
    expect(path.commands[0]).toBe(0); // PATH_M
    expect(path.commands[1]).toBe(3); // PATH_Q
  });

  it('derives a quadratic control independently of cubic handles', () => {
    const anchors: SharedAnchor[] = [
      { x: 0, y: 0, outHandle: { x: 30, y: -30 } },
      { x: 100, y: 0, inHandle: { x: 70, y: -30 } },
    ];
    const path = bezierQuadratic.toPath(anchors);
    expect(path.coords[2]).toBeCloseTo(50);
    expect(path.coords[3]).toBeCloseTo(0);
    expect(bezierQuadratic.evaluate(anchors, 0.5)).toEqual({ x: 50, y: 0 });
  });
});
