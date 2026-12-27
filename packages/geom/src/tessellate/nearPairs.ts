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

/** `n` boxes, each grown on every side by its own `eps`. */
export function grownBoxes(boxes: Float64Array, n: number, eps: ArrayLike<number>): Float64Array {
  const grown = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    grown[k] = boxes[k] - eps[i];
    grown[k + 1] = boxes[k + 1] - eps[i];
    grown[k + 2] = boxes[k + 2] + eps[i];
    grown[k + 3] = boxes[k + 3] + eps[i];
  }
  return grown;
}

/** Calls `visit` with each pair of boxes found, until it returns `true`. */
export type NearPairs = (visit: (a: number, b: number) => boolean) => void;

/**
 * Every pair `a < b` of `n` boxes (`minX, minY, maxX, maxY`), once each, that come
 * within the larger of their two `eps` of each other on both axes, and some within the sum,
 * to be gone through as often as asked. Each box is looked up in one BVH, so the work
 * grows with the pairs found rather than with every pair along one axis.
 */
export function nearPairs(boxes: Float64Array, n: number, eps: ArrayLike<number>): NearPairs {
  const grown = grownBoxes(boxes, n, eps);
  const index = createBoxIndex(grown, n);
  return (visit) => {
    let stopped = false;
    for (let a = 0; a < n && !stopped; a++) {
      index.queryBox(grown.subarray(a * 4, a * 4 + 4), (b) => {
        if (b <= a || !visit(a, b)) return;
        stopped = true;
        return false;
      });
    }
  };
}
