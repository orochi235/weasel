/** A path's stroke as a flat list of segments, each knowing where it sits. */

import type { Path } from '../path';
import { parseSubpaths } from '../booleans/contours';
import type { Point } from '../paths/cubicMath';

/** One segment of a path's stroke, in the order the path draws them. */
export interface PathSegment {
  /** Control points: 2 for a line, 3 for a quadratic, 4 for a cubic. */
  pts: Point[];
  /** Index of its subpath among all the path's subpaths, as `splitSubpaths` counts them. */
  sub: number;
  /** Index within its subpath. */
  index: number;
  /** Segments in its subpath. */
  count: number;
  /** Whether its subpath is closed, so its last segment meets its first. */
  closed: boolean;
  /** Axis-aligned box of the control points, which holds the segment. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

/** `path`'s stroke as segments: a closed subpath includes its closing edge,
 *  an open one does not, and a stationary segment is left out. */
export function pathSegments(path: Path): PathSegment[] {
  const out: PathSegment[] = [];
  parseSubpaths(path, false).forEach(({ segs, closed, index: sub }) => {
    segs.forEach((pts, index) => {
      out.push({ pts, sub, index, count: segs.length, closed, box: segmentBox(pts) });
    });
  });
  return out;
}

export function segmentBox(pts: readonly Point[]): PathSegment['box'] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  return { x0, y0, x1, y1 };
}

/** Whether two boxes overlap or touch. */
export function boxesNear(a: PathSegment['box'], b: PathSegment['box']): boolean {
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}
