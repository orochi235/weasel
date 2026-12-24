/** Which of a path's grabbable parts on screen can be pressed apart from the rest, and from its anchors. */
import { enumerateAnchors, type PathEditTarget } from '@weasel-js/core';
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

/** Hit squares of half-extent `half` around `points`, on screen. */
export interface HitSquares {
  points: readonly Point[];
  half: number;
}

/** The hit squares of every anchor and control handle of `path`, which path edit presses ahead of any part. Undefined
 *  where the scale or their reach is not known. */
export function anchorSquares(
  { path, scale, anchorHitPx }: Pick<PathEditTarget, 'path' | 'scale' | 'anchorHitPx'>,
): HitSquares | undefined {
  if (!scale || anchorHitPx === undefined) return undefined;
  const points = enumerateAnchors(path)
    .flatMap((a) => [a, ...(a.controlIn ? [a.controlIn] : []), ...(a.controlOut ? [a.controlOut] : [])])
    .map((p) => ({ x: p.x * scale.x, y: p.y * scale.y }));
  return { points, half: anchorHitPx };
}

/** The indices of the squares that can be pressed: not wholly under the squares `above` them, which take a press first,
 *  and overlapping no other that is not. */
export function pressableSquares({ points, half }: HitSquares, above?: HitSquares): Set<number> {
  const covered = above ? coveredBy(above, half) : () => false;
  const known = new Map<number, boolean>();
  const open = (i: number): boolean => {
    const is = known.get(i) ?? !covered(points[i]);
    known.set(i, is);
    return is;
  };
  const gap = 2 * half;
  const grid = gridOf(points, gap);
  const out = new Set<number>();
  for (const cell of grid.cells) {
    // Any two in one cell overlap, so only a point alone in its cell is compared with those around it.
    const i = theOnly(cell, open);
    if (i !== null && !some(grid.near(points[i]), (j) => j !== i && within(points[i], points[j], gap) && open(j))) out.add(i);
  }
  return out;
}

/** The one of `indices` that passes `test`, or null when none or a second does. */
function theOnly(indices: readonly number[], test: (i: number) => boolean): number | null {
  let found: number | null = null;
  for (const i of indices) {
    if (!test(i)) continue;
    if (found !== null) return null;
    found = i;
  }
  return found;
}

function some(indices: Iterable<number>, test: (i: number) => boolean): boolean {
  for (const i of indices) if (test(i)) return true;
  return false;
}

/** A box on screen: its left, top, right, and bottom. */
type Box = readonly [number, number, number, number];

/** Whether the square of half-extent `half` around a point lies wholly under `above`, taken together. */
export function coveredBy(above: HitSquares, half: number): (p: Point) => boolean {
  const grid = gridOf(above.points, above.half + half);
  return (p) => {
    let bare: Box[] = [[p.x - half, p.y - half, p.x + half, p.y + half]];
    for (const j of grid.near(p)) {
      const { x, y } = above.points[j];
      bare = bare.flatMap((box) => outside(box, [x - above.half, y - above.half, x + above.half, y + above.half]));
      if (bare.length === 0) return true;
    }
    return false;
  };
}

/** Narrower than this, in screen px, a strip is rounding. */
const SLIVER_PX = 1e-6;

/** The parts of `box` outside `cover`, as boxes. */
function outside(box: Box, cover: Box): Box[] {
  const [l, t, r, b] = box;
  const cl = Math.max(l, cover[0]), ct = Math.max(t, cover[1]), cr = Math.min(r, cover[2]), cb = Math.min(b, cover[3]);
  if (cl >= cr || ct >= cb) return [box];
  const parts: Box[] = [[l, t, cl, b], [cr, t, r, b], [cl, t, cr, ct], [cl, cb, cr, b]];
  return parts.filter((p) => p[2] - p[0] > SLIVER_PX && p[3] - p[1] > SLIVER_PX);
}
