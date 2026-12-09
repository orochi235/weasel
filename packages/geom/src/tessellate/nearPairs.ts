/** Finding which pieces of a fill's outline lie near one another, through a BVH over their boxes. */

import { createBvh, type Bvh } from '../bvh/bvh';

/** A BVH over `n` boxes stored as `minX, minY, maxX, maxY`, keyed by index. */
export function createBoxIndex(boxes: Float64Array, n: number): Bvh<number> {
  function* entries(): Generator<readonly [number, Float64Array]> {
    for (let i = 0; i < n; i++) yield [i, boxes.subarray(i * 4, i * 4 + 4)];
  }
  return createBvh<number>(2, entries());
}

/** The boxes of `n` segments stored as `x0, y0, x1, y1`, as `minX, minY, maxX, maxY`. */
export function segmentBoxes(ends: Float64Array, n: number): Float64Array {
  const boxes = new Float64Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) {
    boxes[i] = Math.min(ends[i], ends[i + 2]);
    boxes[i + 1] = Math.min(ends[i + 1], ends[i + 3]);
    boxes[i + 2] = Math.max(ends[i], ends[i + 2]);
    boxes[i + 3] = Math.max(ends[i + 1], ends[i + 3]);
  }
  return boxes;
}

/**
 * Call `visit` once for every pair `a < b` of `n` boxes (`minX, minY, maxX, maxY`) that come
 * within `eps` of each other on both axes; `visit` returns `true` to stop. Each box is looked up
 * in a BVH, so the work grows with the pairs found rather than with every pair along one axis.
 */
export function forEachNearPair(
  boxes: Float64Array, n: number, eps: number, visit: (a: number, b: number) => boolean | void,
): void {
  const grown = new Float64Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) {
    grown[i] = boxes[i] - eps;
    grown[i + 1] = boxes[i + 1] - eps;
    grown[i + 2] = boxes[i + 2] + eps;
    grown[i + 3] = boxes[i + 3] + eps;
  }
  const index = createBoxIndex(grown, n);
  let stopped = false;
  for (let a = 0; a < n && !stopped; a++) {
    index.queryBox(boxes.subarray(a * 4, a * 4 + 4), (b) => {
      if (b <= a || !visit(a, b)) return;
      stopped = true;
      return false;
    });
  }
}
