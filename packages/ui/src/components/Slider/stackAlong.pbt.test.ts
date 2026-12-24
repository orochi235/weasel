/**
 * Property tests of how a curved slider stacks its readouts: whatever their sizes and normals, no two overlap at the
 * drops handed back.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import type { AlongBox } from './alongBox';
import { stackAlong } from './stackAlong';

const RUNS = 400;
const box = fc.record({ x: fc.integer({ min: 0, max: 150 }), y: fc.integer({ min: 0, max: 150 }), deg: fc.integer({ min: 0, max: 359 }), width: fc.integer({ min: 1, max: 80 }), height: fc.integer({ min: 1, max: 40 }) })
  .map(({ deg, ...b }): AlongBox => ({ ...b, nx: Math.cos((deg * Math.PI) / 180), ny: Math.sin((deg * Math.PI) / 180) }));

type Point = readonly [number, number];

/** The corners of `b`, `drop` px down its normal. */
const corners = (b: AlongBox, drop: number): Point[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([across, down]) => {
  const along = drop + (down * b.height) / 2;
  const side = (across * b.width) / 2;
  return [b.x + b.nx * along - b.ny * side, b.y + b.ny * along + b.nx * side];
});

/** Whether some edge of either outline has the two on opposite sides of it. */
function apart(p: Point[], q: Point[]): boolean {
  return [p, q].some((of) => of.some(([x, y], i) => {
    const [x2, y2] = of[(i + 1) % of.length]!;
    const across = ([px, py]: Point) => ((px - x) * (y2 - y) - (py - y) * (x2 - x)) / Math.hypot(x2 - x, y2 - y);
    const [a, b] = [p.map(across), q.map(across)];
    return Math.max(...a) <= Math.min(...b) + 1e-6 || Math.max(...b) <= Math.min(...a) + 1e-6;
  }));
}

describe('stackAlong', () => {
  it('leaves no two readouts overlapping', async () => {
    const t = tally();
    await fc.assert(fc.property(fc.array(box, { maxLength: 7 }), fc.integer({ min: 1, max: 8 }), (boxes, gap) => {
      const at = stackAlong(boxes, gap).map((drop, i) => corners(boxes[i]!, drop));
      for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) expect(apart(at[i]!, at[j]!)).toBe(true);
      if (boxes.some((b, i) => boxes.slice(0, i).some((c) => !apart(corners(b, 0), corners(c, 0))))) t.count('collided');
    }), runs(RUNS));
    t.atLeast('collided', 100);
  }, timeoutFor(RUNS, 2));
});
