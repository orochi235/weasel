import type { PolygonPath } from '../path';
import type { Point } from './cubicMath';
import { anchorsToPath, pathToAnchors, type PenAnchor } from './anchors';
import { insertAnchorOnSegment } from './anchorEdits';
import { cornerCuts, type CornerCut } from './corners';

/** What stays put of a path while some of its anchors move. */
export interface PathAwayFromAnchors {
  /** The segments touching none of the moving anchors, as open runs; a
   *  subpath none of them is on stays as it was. */
  path: PolygonPath;
  /** Every anchor that is not moving, a lone one with no segment left at it
   *  included. */
  anchors: Point[];
}

/** An open run of `sub` from anchor `from` through `count` segments, its
 *  outer handles dropped, or null when the corners at its ends take all of it.
 *  An end anchor the path cuts a corner at ends the run where that cut meets
 *  the run's edge, as the whole path draws it: an open run's end resolves no corner. */
function run(
  sub: readonly PenAnchor[], from: number, count: number, cutAt: (i: number) => CornerCut | undefined,
): PenAnchor[] | null {
  const out: PenAnchor[] = [];
  for (let j = 0; j <= count; j++) out.push({ ...sub[(from + j) % sub.length] });
  delete out[0].inHandle;
  delete out[out.length - 1].outHandle;
  const last = out[out.length - 1].corner ? cutAt((from + count) % sub.length) : undefined;
  const first = out[0].corner ? cutAt(from % sub.length) : undefined;
  let headT = first?.endT ?? 0;
  if (last) {
    if (count === 1) {
      if (headT >= last.startT) return null;
      headT = last.startT > 0 ? headT / last.startT : 0;
    }
    trimTail(out, last.startT);
  }
  if (first) trimHead(out, headT);
  return out.length < 2 ? null : out;
}

/** Cut `out`'s last segment at `t` and drop what follows it, the whole segment at `t` 0. */
function trimTail(out: PenAnchor[], t: number): void {
  if (t >= 1) return;
  if (t > 0) insertAnchorOnSegment({ anchors: [out], closed: [false] }, { sub: 0, segIdx: out.length - 2, t });
  out.pop();
  delete out[out.length - 1].outHandle;
}

/** Cut `out`'s first segment at `t` and drop what comes before it, the whole segment at `t` 1. */
function trimHead(out: PenAnchor[], t: number): void {
  if (t <= 0) return;
  if (t < 1) insertAnchorOnSegment({ anchors: [out], closed: [false] }, { sub: 0, segIdx: 0, t });
  out.shift();
  delete out[0].inHandle;
}

/**
 * The part of `path` that holds still while the anchors at `moving` (flat
 * indices, as anchor editing numbers them) are dragged: every segment with a
 * moving anchor at either end is dropped, and so are the moving anchors.
 */
export function pathAwayFromAnchors(path: PolygonPath, moving: Iterable<number>): PathAwayFromAnchors {
  const set = pathToAnchors(path);
  const flat = new Set(moving);
  const subs: PenAnchor[][] = [];
  const closed: boolean[] = [];
  const anchors: Point[] = [];
  const cuts = new Map(cornerCuts(path).map((c) => [c.index, c]));
  let base = 0;
  set.anchors.forEach((sub, s) => {
    const n = sub.length;
    const moves = (i: number) => flat.has(base + (i % n));
    const at = base;
    const cutAt = (i: number) => {
      const cut = cuts.get(at + i);
      return cut && cut.anchor.x === sub[i].x && cut.anchor.y === sub[i].y ? cut : undefined;
    };
    for (let i = 0; i < n; i++) if (!moves(i)) anchors.push({ x: sub[i].x, y: sub[i].y });
    const first = sub.findIndex((_, i) => moves(i));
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
        const kept = j < segs && !moves(k) && !moves(k + 1);
        if (kept && runFrom < 0) runFrom = k;
        if (!kept && runFrom >= 0) {
          const piece = run(sub, runFrom % n, k - runFrom, cutAt);
          if (piece) {
            subs.push(piece);
            closed.push(false);
          }
          runFrom = -1;
        }
      }
    }
    base += n;
  });
  return { path: anchorsToPath(subs, closed, path), anchors };
}
