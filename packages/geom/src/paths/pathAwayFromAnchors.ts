import type { PolygonPath } from '../path';
import type { Point } from './cubicMath';
import { anchorsToPath, pathToAnchors, type PenAnchor } from './anchors';

/** What stays put of a path while some of its anchors move. */
export interface PathAwayFromAnchors {
  /** The segments whose drawn extent no move of the moving anchors can
   *  change, as open runs; a subpath none of them is on stays as it was. */
  path: PolygonPath;
  /** Every anchor that is not moving, a lone one with no segment left at it
   *  included. */
  anchors: Point[];
}

/** An open run of `sub` from anchor `from` through `count` segments, its outer handles dropped. Neither end takes a
 *  corner: an end beside a dropped segment that had one would be a corner the move can change. */
function run(sub: readonly PenAnchor[], from: number, count: number): PenAnchor[] {
  const out: PenAnchor[] = [];
  for (let j = 0; j <= count; j++) out.push({ ...sub[(from + j) % sub.length] });
  delete out[0].inHandle;
  delete out[out.length - 1].outHandle;
  return out;
}

/**
 * Which anchors of a subpath of `n` anchors have a corner whose cut a move of
 * the `moves` anchors can change. A corner's cut depends on its angle and its
 * two segments' lengths, so a corner beside a moving anchor can change; and
 * the trims of corners at the two ends of one segment share that segment's
 * length, so a change carries on through each run of consecutive corners.
 * Only an interior anchor of an open subpath takes a corner.
 */
function changingCorners(n: number, closed: boolean, cornered: (i: number) => boolean, moves: (i: number) => boolean): boolean[] {
  const changing = new Array<boolean>(n).fill(false);
  const neighbors = (i: number) => (closed ? [(i + n - 1) % n, (i + 1) % n] : [i - 1, i + 1].filter((j) => j >= 0 && j < n));
  const todo: number[] = [];
  for (let i = 0; i < n; i++) {
    if (cornered(i) && neighbors(i).some(moves)) { changing[i] = true; todo.push(i); }
  }
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    for (const j of neighbors(i)) if (!changing[j] && cornered(j)) { changing[j] = true; todo.push(j); }
  }
  return changing;
}

/**
 * The part of `path` that holds still while the anchors at `moving` (flat
 * indices, as anchor editing numbers them) are dragged, however they move:
 * every segment with a moving anchor at either end is dropped, and so is every
 * segment ending at a corner whose cut the move can change ({@link changingCorners}),
 * since the edge that corner trims is drawn longer or shorter as it moves.
 * Every anchor not moving is kept in `anchors`.
 */
export function pathAwayFromAnchors(path: PolygonPath, moving: Iterable<number>): PathAwayFromAnchors {
  const set = pathToAnchors(path);
  const flat = new Set(moving);
  const subs: PenAnchor[][] = [];
  const closed: boolean[] = [];
  const anchors: Point[] = [];
  let base = 0;
  set.anchors.forEach((sub, s) => {
    const n = sub.length;
    const moves = (i: number) => flat.has(base + (i % n));
    for (let i = 0; i < n; i++) if (!moves(i)) anchors.push({ x: sub[i].x, y: sub[i].y });
    const first = sub.findIndex((_, i) => moves(i));
    const isClosed = set.closed[s];
    const cornered = (i: number) => (isClosed || (i > 0 && i < n - 1)) && sub[i].corner != null;
    const changing = first < 0 ? [] : changingCorners(n, isClosed, cornered, (i) => moves(i));
    const holds = (i: number) => !moves(i) && !changing[i % n];
    if (first < 0) {
      subs.push(sub);
      closed.push(set.closed[s]);
    } else {
      // A closed subpath is walked from a moving anchor, so no kept run wraps.
      const start = set.closed[s] ? first : 0;
      const segs = set.closed[s] ? n : n - 1;
      let runFrom = -1;
      for (let j = 0; j <= segs; j++) {
        const k = start + j;
        const kept = j < segs && holds(k) && holds(k + 1);
        if (kept && runFrom < 0) runFrom = k;
        if (!kept && runFrom >= 0) {
          subs.push(run(sub, runFrom % n, k - runFrom));
          closed.push(false);
          runFrom = -1;
        }
      }
    }
    base += n;
  });
  return { path: anchorsToPath(subs, closed, path), anchors };
}
