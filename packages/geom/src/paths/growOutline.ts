/** The contours a grown region starts from: each with fill on one side, or a line with none on either. */
import type { Path } from '../path';
import { PathBuilder } from './builder';
import { contourBordersNoFill, outsideSide } from './contourSides';
import { crossingsAmong } from './crossingsAmong';
import { lineSegment, pathToCubicContours, type CubicSegment } from './cubicContours';
import { splitAtTurns } from './growOffset';
import { mergeRegion } from './mergeRegion';
import { overlapCuts, type Cut } from './straightOverlaps';
import { frameOf } from '../booleans/rounding';
import type { Point } from './cubicMath';
import { closedSignedArea } from './winding';

type Seg = CubicSegment;

/** A closed contour, and which way its outside lies as `outsideSide` answers it; `null` for a path's only contour
 *  and for one of no area. */
export interface OutlineContour {
  segs: Seg[];
  side: 1 | -1 | null;
}

/**
 * The edges of the region `path` fills, to grow, and its winding, `1` or
 * `-1`. A path with an edge that is not the region's own, or drawn twice, is
 * merged first (`mergeRegion`); any other pays only the search for one.
 * Contours of no area outside the fill, which a merge drops, are kept.
 */
export function outlineOf(path: Path, tol: number): { contours: OutlineContour[]; sigma: 1 | -1 } {
  const snap = tol * 1e-3;
  const drawn = closedContours(path);
  const sided = runTogether(drawn, snap, frameOf(path)) ? null : withSides(drawn);
  if (sided?.every(({ side }, i) => side !== null || drawn.length === 1 || contourBordersNoFill(drawn, i))) {
    return { contours: sided.filter(({ segs, side }) => side !== null || drawn.length === 1 || isThin(segs, snap)), sigma: windingSign(path) };
  }
  const merged = mergeRegion(path, { tolerance: tol });
  const lines = drawn.filter((segs, i) => isThin(segs, snap) && contourBordersNoFill([segs, ...drawn.filter((_, j) => j !== i)], 0));
  return {
    contours: [...withSides(closedContours(merged)), ...lines.map((segs) => ({ segs, side: null }))],
    sigma: windingSign(merged.commands.length > 0 ? merged : path),
  };
}

const windingSign = (path: Path): 1 | -1 => (closedSignedArea(path) < 0 ? -1 : 1);

const withSides = (contours: Seg[][]): OutlineContour[] =>
  contours.map((segs, i) => ({ segs, side: contours.length > 1 ? outsideSide(contours, i) : null }));

/** `path`'s contours as segments, each closed by a straight edge where it does not end where it starts. */
function closedContours(path: Path): Seg[][] {
  const contours: Seg[][] = [];
  for (const contour of pathToCubicContours(path)) {
    const segs = contour.segs.filter((s) => !degenerate(s)).flatMap(splitAtTurns);
    if (segs.length === 0) continue;
    const last = segs.at(-1)!.c,
      first = segs[0]!.c;
    if (last[6] !== first[0] || last[7] !== first[1]) segs.push(lineSegment(last[6], last[7], first[0], first[1]));
    contours.push(segs);
  }
  return contours;
}

function degenerate(s: Seg): boolean {
  const c = s.c;
  return c[0] === c[6] && c[1] === c[7] && c[0] === c[2] && c[1] === c[3] && c[0] === c[4] && c[1] === c[5];
}

/** Whether two of `contours`' segments cross or run along each other. */
function runTogether(contours: readonly Seg[][], snap: number, frame: Point): boolean {
  const segs = contours.flat();
  if (crossingsAmong(segs, undefined, frame).length > 0) return true;
  const cuts: Cut[][] = segs.map(() => []);
  overlapCuts(segs, cuts, snap, frame);
  return cuts.some((on) => on.length > 0) || curvesCoincide(segs, snap);
}

/** Whether two curves run between the same ends, either way, every control within `snap` of the other's. */
function curvesCoincide(segs: readonly Seg[], snap: number): boolean {
  const at = new Map<string, Seg['c'][]>();
  return segs.some(({ c, line }) => {
    if (line) return false;
    const back: Seg['c'] = [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]];
    const seen = [c, back].some((q) => at.get(`${q[0]},${q[1]},${q[6]},${q[7]}`)?.some((p) => p.every((v, k) => Math.abs(v - q[k]!) <= snap)));
    const key = `${c[0]},${c[1]},${c[6]},${c[7]}`;
    at.set(key, [...(at.get(key) ?? []), c]);
    return seen;
  });
}

/** Whether a contour encloses no area to speak of: on average no wider than `snap` along its length. */
function isThin(segs: readonly Seg[], snap: number): boolean {
  const b = new PathBuilder();
  emitContour(b, segs);
  let length = 0;
  for (const { c } of segs) for (let k = 0; k < 6; k += 2) length += Math.hypot(c[k + 2]! - c[k]!, c[k + 3]! - c[k + 1]!);
  return Math.abs(closedSignedArea(b.build())) <= snap * length;
}

/** Append closed contour `segs` to `b`. */
export function emitContour(b: PathBuilder, segs: readonly Seg[]): void {
  const first = segs[0]!;
  b.moveTo(first.c[0], first.c[1]);
  for (const s of segs) {
    if (s.line) b.lineTo(s.c[6], s.c[7]);
    else b.curveTo(s.c[2], s.c[3], s.c[4], s.c[5], s.c[6], s.c[7]);
  }
  b.close();
}
