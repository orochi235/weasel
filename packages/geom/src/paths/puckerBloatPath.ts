/**
 * Pucker or bloat a path: pull its anchors toward the center of its bounds
 * and push its handles away, or the reverse.
 */
import type { Path } from '../path';
import { boundsOfPath } from './bounds';
import { dotOf, mapContours } from './contourSamples';
import { lineSegment } from './cubicContours';

/** How far a path is puckered or bloated. */
export interface PuckerBloatPathOptions {
  /**
   * A fraction of each handle's distance from the center. Positive bloats:
   * handles move that far away from the center, anchors half as far toward
   * it, so segments bulge outward. Negative puckers: handles move toward the
   * center and anchors away, so the anchors become spikes.
   */
  amount: number;
  /** The point anchors and handles move toward or away from, so several
   *  shapes puckered about one point move as one. Default the center of the
   *  path's bounds. */
  center?: { x: number; y: number };
}

/**
 * `path` puckered or bloated about the center of its bounds. A straight
 * segment moves as a curve with its handles a third of the way along from
 * each end. A dot, segments of no length, moves as one anchor. A subpath
 * with no segment, a lone `M`, stays as it is. An
 * `amount` of zero answers `path` itself.
 */
export function puckerBloatPath(path: Path, opts: PuckerBloatPathOptions): Path {
  const { amount } = opts;
  if (!(amount !== 0 && Number.isFinite(amount))) return path;
  const { x: cx, y: cy } = opts.center ?? centerOf(boundsOfPath(path));
  const handle = (x: number, y: number): [number, number] => [x + (x - cx) * amount, y + (y - cy) * amount];
  const anchor = (x: number, y: number): [number, number] => [x - (x - cx) * amount / 2, y - (y - cy) * amount / 2];
  return mapContours(path, ({ segs, closed }) => {
    const dot = dotOf({ segs, closed });
    if (dot) {
      // A dot has no handles to push: it moves as the anchor it is.
      const [x, y] = anchor(dot.x, dot.y);
      return { closed, segs: segs.map(() => lineSegment(x, y, x, y)) };
    }
    return { closed, segs: segs.map(({ c }) => ({
      c: [...anchor(c[0], c[1]), ...handle(c[2], c[3]), ...handle(c[4], c[5]), ...anchor(c[6], c[7])] as typeof c,
      line: false,
    })) };
  });
}

const centerOf = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
