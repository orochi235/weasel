import { describe, expect, it } from 'vitest';
import { PathBuilder } from './builder';
import { withCorner } from './cornerSpec';
import { offsetCornerTraces } from './cornerOffset';
import type { CornerShape } from './cornerShape';

const square = (shape: CornerShape) => withCorner(
  new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build(),
  0, { shape, radius: 10 },
);

describe('offsetCornerTraces', () => {
  it.each(['round', 'square'] as const)('moves a convex %s corner outward on a grown outline', (shape) => {
    const [trace] = offsetCornerTraces(square(shape), 2);
    expect(trace.anchor.x).toBeCloseTo(-2);
    expect(trace.anchor.y).toBeCloseTo(-2);
    expect(trace.spec.radius).toBeCloseTo(12);
  });

  it.each(['round', 'square'] as const)('moves a concave %s corner into its notch on a grown outline', (shape) => {
    const ell = withCorner(
      new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 50).lineTo(50, 50).lineTo(50, 100).lineTo(0, 100).close().build(),
      3, { shape, radius: 10 },
    );
    const [trace] = offsetCornerTraces(ell, 2);
    expect(trace.anchor.x).toBeCloseTo(52);
    expect(trace.anchor.y).toBeCloseTo(52);
    expect(trace.spec.radius).toBeCloseTo(8);
  });

  it('resizes a corner clamped to its short edge from the cut it draws', () => {
    const narrow = withCorner(
      new PathBuilder().moveTo(0, 0).lineTo(20, 0).lineTo(20, 100).lineTo(0, 100).close().build(),
      0, { shape: 'round', radius: 30 },
    );
    const [trace] = offsetCornerTraces(narrow, 2);
    expect(trace.spec.radius).toBeCloseTo(22);
    expect(trace.end.x).toBeCloseTo(20);
    expect(trace.end.y).toBeCloseTo(-2);
  });

  it('keeps its trace exact far from 0', () => {
    const X = 1e7 + 0.25;
    const far = withCorner(
      new PathBuilder().autoOrigin().moveTo(X, X).lineTo(X + 100, X).lineTo(X + 100, X + 100).lineTo(X, X + 100).close().build(),
      0, { shape: 'round', radius: 10 },
    );
    const [trace] = offsetCornerTraces(far, 2);
    expect(trace.start.x).toBeCloseTo(X - 2, 6);
    expect(trace.start.y).toBeCloseTo(X + 10, 6);
    expect(trace.end.x).toBeCloseTo(X + 10, 6);
  });
});

describe('offsetCornerTraces on a shallow wedge', () => {
  it('reads a convex apex as convex when its far edge lies inside the first probe', () => {
    const tri = withCorner(new PathBuilder().moveTo(-100, 0).lineTo(0, 0.2).lineTo(100, 0).close().build(), 1, { shape: 'round', radius: 50 });
    const [trace] = offsetCornerTraces(tri, 1);
    expect(trace.anchor.y).toBeGreaterThan(0.2);
  });
});

describe('offsetCornerTraces on an open outline', () => {
  it('reads its corners as the closed outline an offset grows, whatever its open-fill rule', () => {
    const open = withCorner(
      new PathBuilder().setOpenFill('none').moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).build(),
      1, { shape: 'round', radius: 10 },
    );
    const [trace] = offsetCornerTraces(open, 2);
    expect(trace.anchor.x).toBeCloseTo(102);
    expect(trace.anchor.y).toBeCloseTo(-2);
    expect(trace.spec.radius).toBeCloseTo(12);
  });
});

describe('offsetCornerTraces on a bevel', () => {
  it.each([[2, 10 - 2 * Math.SQRT2], [-2, 10 + 2 * Math.SQRT2]])('puts a convex bevel grown by %d on its offset chord', (d, chord) => {
    const [trace] = offsetCornerTraces(square('bevel'), d);
    expect(trace.anchor.x).toBeCloseTo(-d);
    expect(trace.anchor.y).toBeCloseTo(-d);
    expect(trace.start.x + trace.start.y).toBeCloseTo(chord);
    expect(trace.end.x + trace.end.y).toBeCloseTo(chord);
  });
});
