/**
 * Bend a shape along a spine: the shape's x becomes distance along the spine
 * and its y distance off it, along the spine's normal. A straight edge of the
 * shape comes out curved wherever the spine bends, so each segment is
 * sampled through the warp and refit to cubics within a tolerance; anchors
 * stay where they were, so a corner of the shape stays a corner.
 */
import type { Path, PolygonPath } from '../path';
import { cubicBounds } from '../curve';
import { PathBuilder } from './builder';
import { pathToCubicContours, type CubicContour } from './cubicContours';
import type { Point } from './cubicMath';
import { bentContour, joinPieces, type Bend } from './bendWarp';
import { measurePath } from './pathMeasure';
import { worldCoords } from './pathOrigin';
import { schneiderFit } from './schneiderFit';

/** The `tolerance` {@link bendAlongPath} refits its curves to when none is given, in world units. */
export const DEFAULT_BEND_TOLERANCE = 0.5;

/** How a shape is laid along its spine. */
export interface BendAlongPathOptions {
  /**
   * `'stretch'`, the default, spreads the shape's width over the spine's
   * whole length. `'natural'` keeps its width: one unit across the shape is
   * one unit along the spine, starting at the spine's start. A shape longer
   * than an open spine runs on straight past its end; round a closed spine it
   * wraps, carrying on from the start again.
   */
  fit?: 'stretch' | 'natural';
  /** Where across the shape's height the spine runs, 0 at its top and 1 at
   *  its bottom. Default 0.5, the middle. */
  baseline?: number;
  /** Lay the shape on the other side of the spine, mirrored across it. */
  flip?: boolean;
  /** How far the refit curves may stray from the exact bend, in world
   *  units. Default {@link DEFAULT_BEND_TOLERANCE}, 0.5. */
  tolerance?: number;
  /** The box the shape's x and y are read against, so several shapes bent
   *  with one box bend as one. Default the shape's own bounds. */
  frame?: { x: number; y: number; width: number; height: number };
}

/**
 * `shape` bent along `spine`. A spine heading left to right keeps the shape
 * upright; one heading the other way turns it over, as a road sign painted
 * along a lane does. Returns `null` when the spine has no length or the shape
 * nothing to bend.
 */
export function bendAlongPath(shape: Path, spine: Path, opts: BendAlongPathOptions = {}): PolygonPath | null {
  const tolerance = Math.max(opts.tolerance ?? DEFAULT_BEND_TOLERANCE, 1e-3);
  const measure = measurePath(spine, { flattenTolerance: tolerance / 4, keepCorners: true });
  if (measure === null || measure.length === 0) return null;
  const contours = pathToCubicContours(shape, { keepDots: true });
  if (contours.length === 0) return null;

  const box = opts.frame ?? boundsOf(contours);
  const stretch = (opts.fit ?? 'stretch') === 'stretch';
  const bend: Bend = {
    measure,
    x0: box.x,
    y0: box.y + box.height * (opts.baseline ?? 0.5),
    along: stretch && box.width > 0 ? measure.length / box.width : 1,
    side: opts.flip ? -1 : 1,
  };

  // A sample every few tolerances along the bent outline keeps the warp's own
  // curvature inside what the fit can see.
  const step = Math.max(tolerance * 4, 0.5);
  const b = PathBuilder.like(shape);
  for (const contour of contours) appendBent(b, contour, bend, step, tolerance);
  return b.build();
}

/** The box round the contours the bend draws, dots included, so a point it leaves out, a lone move, moves nothing it
 *  draws. */
function boundsOf(contours: readonly CubicContour[]): { x: number; y: number; width: number; height: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { segs } of contours) {
    for (const { c } of segs) {
      const [x0, y0, x1, y1] = cubicBounds(...c);
      minX = Math.min(minX, x0); minY = Math.min(minY, y0);
      maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1);
    }
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** `contour` bent by `bend`, appended to `b`. One that comes out with no length is a dot, drawn as a line to where it
 *  is. */
function appendBent(b: PathBuilder, contour: CubicContour, bend: Bend, step: number, tolerance: number): void {
  const bent = bentContour(contour, bend, step);
  const bridges = joinPieces(bent);
  const { pieces } = bent;
  const start = pieces[0]![0]!;
  let pen = start;
  let drew = false;
  const lineTo = (p: Point) => {
    if (p.x === pen.x && p.y === pen.y) return;
    b.lineTo(p.x, p.y);
    pen = p;
    drew = true;
  };
  b.moveTo(start.x, start.y);
  pieces.forEach((piece, k) => {
    const end = appendFit(b, piece, tolerance);
    if (end) { pen = end; drew = true; }
    const bridge = bridges[k];
    if (!bridge) return;
    bridge.forEach(lineTo);
    // The close draws a closed contour's last line back to its start.
    if (k + 1 < pieces.length) lineTo(pieces[k + 1]![0]!);
  });
  if (!drew) b.lineTo(start.x, start.y);
  if (contour.closed) b.close();
}

/** `points` fit to cubics within `tolerance` and appended to `b`, whose pen is at the first; the last point drawn. */
function appendFit(b: PathBuilder, points: readonly Point[], tolerance: number): Point | null {
  const distinct = points.filter((p, i) => i === 0 || p.x !== points[i - 1]!.x || p.y !== points[i - 1]!.y);
  if (distinct.length < 2) return null;
  const fit = schneiderFit(distinct, tolerance);
  const { commands } = fit;
  const coords = worldCoords(fit);
  // The fit opens with an M at the first sample, which the pen already holds.
  for (let i = 1, ci = 2; i < commands.length; i++, ci += 6) {
    b.curveTo(coords[ci]!, coords[ci + 1]!, coords[ci + 2]!, coords[ci + 3]!, coords[ci + 4]!, coords[ci + 5]!);
  }
  return distinct[distinct.length - 1]!;
}
