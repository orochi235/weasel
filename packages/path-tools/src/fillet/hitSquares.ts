/** Which of a set of equal hit squares on screen can be pressed apart from the rest. */
import type { Point } from '@weasel-js/geom';

/** `points` sorted into square cells `size` wide. */
function gridOf(points: readonly Point[], size: number) {
  const cells = new Map<string, number[]>();
  const cellOf = (v: number): number => Math.floor(v / size);
  points.forEach((p, i) => {
    const key = `${cellOf(p.x)},${cellOf(p.y)}`;
    const cell = cells.get(key);
    if (cell) cell.push(i);
    else cells.set(key, [i]);
  });
  return {
    cells: cells.values(),
    /** The indices in the cell of `p` and the eight around it, which hold every point within `size` of it. */
    *near(p: Point): Generator<number> {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) yield* cells.get(`${cellOf(p.x) + dx},${cellOf(p.y) + dy}`) ?? [];
      }
    },
  };
}

const within = (a: Point, b: Point, reach: number): boolean =>
  Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach;

/** The indices of `points`, on screen, whose square of half-extent `half` overlaps no other's. */
export function uncrowdedSquares(points: readonly Point[], half: number): Set<number> {
  const gap = 2 * half;
  const grid = gridOf(points, gap);
  const out = new Set<number>();
  for (const cell of grid.cells) {
    // Any two in one cell overlap, so only a point alone in its cell is compared with those around it.
    if (cell.length > 1) continue;
    const [i] = cell;
    if (!someOther(grid.near(points[i]), i, (j) => within(points[i], points[j], gap))) out.add(i);
  }
  return out;
}

function someOther(indices: Iterable<number>, i: number, test: (j: number) => boolean): boolean {
  for (const j of indices) if (j !== i && test(j)) return true;
  return false;
}
