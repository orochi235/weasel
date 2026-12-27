import { describe, it, expect } from 'vitest';
import type { FlattenedContours } from './crossings';
import { edgesOf, weld } from './outlineEdges';

const contours = (rings: number[][]): FlattenedContours => {
  const flat: FlattenedContours = { coords: [], contourStarts: [], anchorA: [], anchorB: [], anchorT: [] };
  for (const ring of rings) {
    flat.contourStarts.push(flat.coords.length / 2);
    flat.coords.push(...ring);
  }
  flat.anchorA = flat.coords.slice(flat.coords.length / 2).map(() => 0);
  flat.anchorB = flat.anchorA.slice();
  flat.anchorT = flat.anchorA.slice();
  return flat;
};

describe('welding', () => {
  // Alone, the tip and the small corner lie 50 of their tolerances apart; the large contour's reaches both.
  const tip = [-5e-8, 0, -1, 1, -1, -1];
  const small = [0, 0, 1, -1, 1, 0];
  const large = [0, 0, 100, 1, 100, 100];

  it.each([
    ['tip first', [tip, small, large]],
    ['large first', [large, small, tip]],
  ])('keeps edges that shared an end together, %s', (_name, rings) => {
    const edges = edgesOf(contours(rings));
    const shared = edges.flatMap((e) => [e.from, e.to]).filter((n) => n.x === 0 && n.y === 0);
    expect(shared).toHaveLength(4);
    weld(edges);
    expect(new Set(shared.map((n) => `${n.x},${n.y}`)).size).toBe(1);
  });
});
