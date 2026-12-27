/**
 * Booleans that keep curves: the operands' outlines are cut where they
 * cross, every piece is kept or dropped by the winding on its two sides, and
 * the kept pieces are joined back into loops. Each curve in the result is a
 * piece of an input curve, cut by de Casteljau subdivision.
 */

import type { Path, PathFillRule, PolygonPath } from '../path';
import { PATH_C, PATH_Q } from '../commands';
import { resolveCorners } from '../paths/corners';
import { type Contour, type Seg, clockwiseFirst, reverseContour } from './contourSegments';
import { parseContours } from './contours';
import { writePath } from './cutRegions';
import { type Edge, cutEdges } from './curveEdges';
import { type CoveredEdge, coverEdges, reversed } from './curveClassify';
import { traceLoops } from './curveTrace';
import { outlineSet } from './outlineCasts';
import { frameOf } from './rounding';
import type { Point } from '../paths/cubicMath';

/** Inputs with more segments than this go to the polygon clipper: classifying every edge by winding grows with edges times segments. */
const MAX_SEGMENTS = 4096;

function hasCurve(path: Path): boolean {
  const p = resolveCorners(path);
  return p.kind === 'polygon' && p.commands.some((c) => c === PATH_C || c === PATH_Q);
}

/** Drop a loop's closing line where it ends at the loop's start, so `Z` draws it. */
function closingTrimmed(loop: Seg[]): Seg[] {
  if (loop.length < 2) return loop;
  const last = loop[loop.length - 1];
  return last.length === 2 ? loop.slice(0, -1) : loop;
}

/** The operands' outlines cut at every crossing, each piece knowing which operands cover its two sides. */
export interface CurveCut {
  edges: CoveredEdge[];
  vertexCount: number;
  /** Per operand, whether its largest contour turns with its fill on the right. */
  clockwise: boolean[];
}

/**
 * `paths` cut against each other, curves kept. Null where the polygon
 * clipper should answer instead: when no input has a curve, when the inputs
 * are very large, and where the cut's edges and the curves' winding
 * disagree, as where a third outline runs between two that rounding makes one.
 * Outlines that share a stretch of one line or curve, as near as their
 * coordinates' rounding, are cut where it starts and ends, and the pieces along
 * it become one edge that both own; any wider gap between two outlines is kept.
 */
export function cutPaths(paths: readonly Path[]): CurveCut | null {
  if (!paths.some(hasCurve)) return null;
  return cutContours(
    paths.map((p) => parseContours(p)),
    paths.map((p): PathFillRule => (p.kind === 'polygon' ? p.fillRule : 'nonzero')),
    paths.map(frameOf),
  );
}

/**
 * {@link cutPaths} on operands already read into contours, each filled by its
 * own rule, straight lines or not. `frames` says where each operand's
 * coordinates were measured from when they were stored; without it they are
 * taken as exact, and only outlines that coincide are one.
 */
export function cutContours(
  operands: readonly Contour[][], rules: readonly PathFillRule[], frames: readonly Point[] = [],
): CurveCut | null {
  const count = operands.reduce((n, cs) => n + cs.reduce((m, c) => m + c.length, 0), 0);
  if (count === 0 || count > MAX_SEGMENTS) return null;

  const arrangement = cutEdges(operands, frames);
  const edges = coverEdges(arrangement.edges, arrangement.contours.map((cs, i) => outlineSet(cs, rules[i])));
  if (!edges) return null;
  return { edges, vertexCount: arrangement.points.length, clockwise: operands.map(clockwiseFirst) };
}

/**
 * The plane split by `label`, given whether each operand covers a point: for
 * every label other than -1 that holds somewhere, the closed loops bounding
 * where it holds, each with its region on the left. Null when a boundary does
 * not close into loops, as at a vertex where two outlines leave in the same
 * direction and stay together.
 */
export function curveRegions(cut: CurveCut, label: (inside: boolean[]) => number): Map<number, Contour[]> | null {
  const sides = new Map<number, Edge[]>();
  const add = (k: number, e: Edge) => {
    const list = sides.get(k);
    if (list) list.push(e); else sides.set(k, [e]);
  };
  for (const { edge, inL, inR } of cut.edges) {
    const l = label(inL), r = label(inR);
    if (l === r) continue;
    if (l !== -1) add(l, edge);
    if (r !== -1) add(r, reversed(edge));
  }
  const out = new Map<number, Contour[]>();
  for (const [k, edges] of sides) {
    const loops = traceLoops(edges, cut.vertexCount);
    if (!loops) return null;
    out.set(k, loops);
  }
  return out;
}

/** `loops` as a nonzero path, turned clockwise when `clockwise`, closing lines left to `Z`. */
export function writeLoops(loops: readonly Contour[], clockwise: boolean): PolygonPath {
  const turned = clockwise ? loops.map(reversedFromFirst) : loops;
  return writePath(turned.map((l) => ({ segs: closingTrimmed(l), closed: true })), 'nonzero');
}

/**
 * The region of the plane where `keep` holds, given whether each of `paths`
 * covers a point, as a nonzero path whose curves are pieces of the inputs'.
 * Null where {@link cutPaths} or {@link curveRegions} is.
 */
export function curveBoolean(paths: readonly Path[], keep: (inside: boolean[]) => boolean): PolygonPath | null {
  const cut = cutPaths(paths);
  if (!cut) return null;
  const regions = curveRegions(cut, (inside) => (keep(inside) ? 0 : -1));
  if (!regions) return null;
  // Keep the first operand's turning direction, so a curve that comes through whole comes back as it went in.
  return writeLoops(regions.get(0) ?? [], cut.clockwise[0]);
}

/** `loop` reversed, starting at the segment that reverses its first. */
function reversedFromFirst(loop: Contour): Contour {
  const rev = reverseContour(loop);
  return [rev[rev.length - 1], ...rev.slice(0, -1)];
}
