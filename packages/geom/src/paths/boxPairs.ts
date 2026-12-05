/** Which of many boxes meet, found by a sweep rather than by trying every pair. */
import type { Box } from '../box';

/**
 * Every pair `[i, j]`, `i < j`, of `boxes` that meet or touch once each is
 * grown by `pad` on every side, in order of `i` and then `j`: the order a
 * loop over every pair would find them in. A box with a `NaN` or its corners
 * swapped meets none.
 */
export function boxPairs(boxes: readonly Box[], pad = 0): [number, number][] {
  const order = boxes.map((_, i) => i).filter((i) => boxes[i]![0] <= boxes[i]![2] && boxes[i]![1] <= boxes[i]![3])
    .sort((a, b) => boxes[a]![0] - boxes[b]![0]);
  const out: [number, number][] = [];
  let live: number[] = [];
  for (const i of order) {
    const b = boxes[i]!;
    live = live.filter((j) => boxes[j]![2] + 2 * pad >= b[0]);
    for (const j of live) {
      const o = boxes[j]!;
      if (o[1] <= b[3] + 2 * pad && b[1] <= o[3] + 2 * pad) out.push(i < j ? [i, j] : [j, i]);
    }
    live.push(i);
  }
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}
