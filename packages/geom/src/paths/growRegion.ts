/**
 * A filled region grown outward by a distance: each contour's edges moved out
 * along their normals, convex corners joined, and the overlaps that leaves
 * fill once under `'nonzero'`. Curves stay curves.
 */
import { cubicEvalAt } from '../curve';
import { nearestOnPath } from '../nearest';
import type { Path, PolygonPath } from '../path';
import { PathBuilder } from './builder';
import { contourBordersNoFill, outsideSide } from './contourSides';
import { crossingsAmong } from './crossingsAmong';
import { lineSegment, pathToCubicContours, splitSegment, type CubicSegment } from './cubicContours';
import { arc, endTangent, normal, offsetSeg, splitAtTurns, startTangent, type Ctx } from './growOffset';
import { mergeRegion } from './mergeRegion';
import { worldCoords } from './pathOrigin';
import { overlapCuts, type Cut } from './straightOverlaps';
import { closedSignedArea } from './winding';

/** Options for {@link growRegion}. */
export interface GrowRegionOptions {
  /** How a convex corner turns. `'miter'` keeps it sharp, as a pseudo-distance
   *  field draws it; `'round'` follows the true distance. Default `'miter'`. */
  join?: 'miter' | 'round';
  /** Past this ratio of miter length to distance a miter corner is beveled.
   *  Default 4. */
  miterLimit?: number;
  /** How far a grown curve may stray from the true offset, in the path's
   *  units. Default 0.1. */
  tolerance?: number;
}

type Pt = [number, number];
type Seg = CubicSegment;

/**
 * The region `path` fills under `'nonzero'`, grown by `distance` (> 0), as a
 * path that fills it under `'nonzero'`. Every subpath counts as closed. A
 * path whose contours cross or run along each other is first merged
 * (`mergeRegion`), so each edge has fill on one side; one with none pays only
 * the search for them. Each contour is then replaced by its offset, so where
 * grown parts meet the contours
 * overlap rather than merge, and a hole grown shut fills: its offset is
 * dropped once no point of it lies the distance from the hole. At an inside corner the two offset edges are cut back to where they
 * cross; where they do not, the gap is passed through the corner's original
 * point, which closes it with a loop inside the fill. `mergeRegion`
 * redraws the result as its outline alone, for a stroke.
 *
 * What it costs: one segment per curve, more where `tolerance` needs the curve
 * split; a miter corner between two straight edges costs nothing, one beside
 * a curve gains an anchor or two, a round corner an arc, and an inside corner
 * whose edges do not cross two.
 */
export function growRegion(path: Path, distance: number, opts: GrowRegionOptions = {}): PolygonPath {
  const b = new PathBuilder();
  if (!(distance > 0)) return b.build();
  const tol = opts.tolerance ?? 0.1;
  let contours = closedContours(path);
  if (crossOrOverlap(contours, tol * 1e-3)) {
    const merged = mergeRegion(path, { tolerance: tol });
    // A region of no area merges to nothing; its edges still grow.
    if (merged.commands.length > 0) {
      path = merged;
      contours = closedContours(merged);
    }
  }
  const sigma = closedSignedArea(path) < 0 ? -1 : 1;
  const ctx: Ctx = { d: distance, sigma, tol, join: opts.join ?? 'miter', miterLimit: opts.miterLimit ?? 4 };
  // Each contour grows toward the side the whole region leaves unfilled: a
  // hole into itself, a separate shape outward whichever way it is wound.
  // One inside the fill, or with no area, follows the path's winding. Every
  // contour is then wound by that side, so grown shapes that meet add up.
  contours.forEach((segs, i) => {
    const side = contours.length > 1 ? outsideSide(contours, i) : null;
    if (side === null && contours.length > 1 && contourBordersNoFill(contours, i)) {
      const contour = new PathBuilder();
      emitContour(contour, segs);
      if (closedSignedArea(contour.build()) !== 0) return;
    }
    const grown = growContour(segs, side === null ? ctx : { ...ctx, sigma: side });
    if (collapsed(segs, grown, ctx)) return;
    emitContour(b, side !== null && side !== sigma ? reversedPieces(grown) : grown.flatMap((g) => [...g.pieces, ...g.join]));
  });
  return b.build();
}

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

/** Whether two of `contours`' segments cross, or two straight ones run along each other past an end of one. */
function crossOrOverlap(contours: readonly Seg[][], snap: number): boolean {
  const segs = contours.flat();
  if (crossingsAmong(segs).length > 0) return true;
  const cuts: Cut[][] = segs.map(() => []);
  overlapCuts(segs, cuts, snap);
  return cuts.some((on) => on.some((c) => c.t > 1e-9 && c.t < 1 - 1e-9));
}

/** One source segment's offset pieces, and the pieces joining it to the next. */
interface Grown {
  pieces: Seg[];
  join: Seg[];
}

function growContour(segs: readonly Seg[], ctx: Ctx): Grown[] {
  const out: Grown[] = segs.map((s) => ({
    pieces: offsetSeg(s, ctx, 0),
    join: [],
  }));
  for (let i = 0; i < segs.length; i++) {
    const j = (i + 1) % segs.length;
    const tin = endTangent(segs[i]!.c),
      tout = startTangent(segs[j]!.c);
    const v: Pt = [segs[j]!.c[0], segs[j]!.c[1]];
    out[i]!.join = joinPieces(out[i]!, out[j]!, v, tin, tout, ctx);
  }
  return out;
}

function joinPieces(prev: Grown, next: Grown, v: Pt, tin: Pt, tout: Pt, ctx: Ctx): Seg[] {
  const a = endOf(prev.pieces.at(-1)!),
    b = startOf(next.pieces[0]!);
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (gap <= ctx.tol * 1e-3) return [];
  const cross = tin[0] * tout[1] - tin[1] * tout[0];
  const dot = tin[0] * tout[0] + tin[1] * tout[1];
  // A U-turn is convex whichever way rounding tipped its cross product, and
  // its round join turns outward: by sigma, not by that sign.
  const uTurn = Math.abs(cross) < 1e-9 && dot < 0;
  const convex = ctx.sigma * cross > 0 || uTurn;
  if (gap <= ctx.tol) {
    const snapped = snap(prev, next, a, b);
    if (snapped) return snapped;
  }
  if (!convex) {
    if (trimAtCrossing(prev, next)) return [];
    return [lineSegment(a[0], a[1], v[0], v[1]), lineSegment(v[0], v[1], b[0], b[1])];
  }
  const nin = normal(tin, ctx.sigma),
    nout = normal(tout, ctx.sigma);
  if (ctx.join === 'round') return arc(v, ctx.d, nin, uTurn ? ctx.sigma * Math.PI : Math.atan2(cross, dot), ctx.tol);
  const cos = nin[0] * nout[0] + nin[1] * nout[1];
  if (1 + cos < 1e-9 || Math.sqrt(2 / (1 + cos)) > ctx.miterLimit) return [lineSegment(a[0], a[1], b[0], b[1])];
  const k = ctx.d / (1 + cos);
  const m: Pt = [v[0] + (nin[0] + nout[0]) * k, v[1] + (nin[1] + nout[1]) * k];
  return miter(prev, next, m);
}

/** A gap inside the tolerance closed by moving a curve's end across it, its
 *  handle with it, rather than by a segment of its own. Null between two
 *  straight pieces, which a join meets exactly at no cost. */
function snap(prev: Grown, next: Grown, a: Pt, b: Pt): Seg[] | null {
  const p = prev.pieces.at(-1)!,
    n = next.pieces[0]!;
  if (n === p) return [lineSegment(n.c[6], n.c[7], a[0], a[1])];
  if (!n.line) {
    next.pieces[0] = {
      c: [a[0], a[1], n.c[2] + a[0] - n.c[0], n.c[3] + a[1] - n.c[1], n.c[4], n.c[5], n.c[6], n.c[7]],
      line: false,
    };
    return [];
  }
  if (p.line) return null;
  prev.pieces[prev.pieces.length - 1] = {
    c: [p.c[0], p.c[1], p.c[2], p.c[3], p.c[4] + b[0] - p.c[6], p.c[5] + b[1] - p.c[7], b[0], b[1]],
    line: false,
  };
  return [];
}

/** The miter point joined in, a straight edge either side carried on to it
 *  rather than gaining an anchor. */
function miter(prev: Grown, next: Grown, m: Pt): Seg[] {
  const p = prev.pieces.at(-1)!,
    n = next.pieces[0]!;
  const out: Seg[] = [];
  if (p.line && p !== n) prev.pieces[prev.pieces.length - 1] = lineSegment(p.c[0], p.c[1], m[0], m[1]);
  else out.push(lineSegment(p.c[6], p.c[7], m[0], m[1]));
  if (n.line && p !== n) next.pieces[0] = lineSegment(m[0], m[1], n.c[6], n.c[7]);
  else out.push(lineSegment(m[0], m[1], n.c[0], n.c[1]));
  return out;
}

/**
 * Cut the offset pieces either side of an inside corner back to where they
 * cross, when they do. The crossing is found on a flattening of each, and both
 * cut ends are moved onto the one point between them.
 */
function trimAtCrossing(prev: Grown, next: Grown): boolean {
  const p = prev.pieces.at(-1)!,
    n = next.pieces[0]!;
  if (p === n) return false;
  const hit = crossing(p.c, n.c);
  if (hit === null) return false;
  const left = hit[0] >= 1 ? p : splitSegment(p, hit[0])[0];
  const right = hit[1] <= 0 ? n : splitSegment(n, hit[1])[1];
  const x = (left.c[6] + right.c[0]) / 2,
    y = (left.c[7] + right.c[1]) / 2;
  prev.pieces[prev.pieces.length - 1] = left.line
    ? lineSegment(left.c[0], left.c[1], x, y)
    : {
        c: [left.c[0], left.c[1], left.c[2], left.c[3], left.c[4] + x - left.c[6], left.c[5] + y - left.c[7], x, y],
        line: false,
      };
  next.pieces[0] = right.line
    ? lineSegment(x, y, right.c[6], right.c[7])
    : {
        c: [
          x,
          y,
          right.c[2] + x - right.c[0],
          right.c[3] + y - right.c[1],
          right.c[4],
          right.c[5],
          right.c[6],
          right.c[7],
        ],
        line: false,
      };
  return true;
}

const CROSS_SAMPLES = 32;

/** Where `a` crosses `b`, as a parameter on each: the crossing nearest `a`'s
 *  end and `b`'s start, or `null` when they do not cross. */
function crossing(a: Seg['c'], b: Seg['c']): [number, number] | null {
  const pa = flatten(a),
    pb = flatten(b);
  let best: [number, number] | null = null,
    score = Infinity;
  for (let i = 0; i < CROSS_SAMPLES; i++) {
    for (let j = 0; j < CROSS_SAMPLES; j++) {
      const hit = segmentsCross(pa[i]!, pa[i + 1]!, pb[j]!, pb[j + 1]!);
      if (hit === null) continue;
      const ta = (i + hit[0]) / CROSS_SAMPLES,
        tb = (j + hit[1]) / CROSS_SAMPLES;
      if (ta <= 1e-9 || tb >= 1 - 1e-9 || 1 - ta + tb >= score) continue;
      score = 1 - ta + tb;
      best = [ta, tb];
    }
  }
  return best;
}

function flatten(c: Seg['c']): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= CROSS_SAMPLES; i++) out.push(cubicEvalAt(...c, i / CROSS_SAMPLES));
  return out;
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): [number, number] | null {
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-18) return null;
  const u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const w = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return u >= 0 && u <= 1 && w >= 0 && w <= 1 ? [u, w] : null;
}

function degenerate(s: Seg): boolean {
  const c = s.c;
  return c[0] === c[6] && c[1] === c[7] && c[0] === c[2] && c[1] === c[3] && c[0] === c[4] && c[1] === c[5];
}

const startOf = (s: Seg): Pt => [s.c[0], s.c[1]];
const endOf = (s: Seg): Pt => [s.c[6], s.c[7]];

/** Whether no point of `grown` lies as far from its source contour as the
 *  distance, short of the tolerance: a hole grown past its own center, whose
 *  offset folds back inside it and would reopen it. */
function collapsed(source: readonly Seg[], grown: readonly Grown[], ctx: Ctx): boolean {
  const reach = ctx.d - ctx.tol;
  if (!(reach > 0)) return false;
  const src = new PathBuilder();
  emitContour(src, source);
  const built = src.build();
  const { commands } = built, coords = worldCoords(built);
  for (const g of grown) for (const s of [...g.pieces, ...g.join]) {
    for (const t of [0, 0.5]) {
      const [x, y] = cubicEvalAt(...s.c, t);
      if ((nearestOnPath(commands, coords, x, y, { x: 0, y: 0 })?.distance ?? Infinity) > reach) return false;
    }
  }
  return true;
}

/** `grown`'s pieces and joins in order, traveled the other way. */
function reversedPieces(grown: readonly Grown[]): Seg[] {
  const out: Seg[] = [];
  for (const g of grown) for (const s of [...g.pieces, ...g.join]) {
    const c = s.c;
    out.push({ c: [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]], line: s.line });
  }
  return out.reverse();
}

function emitContour(b: PathBuilder, segs: readonly Seg[]): void {
  const first = segs[0]!;
  b.moveTo(first.c[0], first.c[1]);
  for (const s of segs) {
    if (s.line) b.lineTo(s.c[6], s.c[7]);
    else b.curveTo(s.c[2], s.c[3], s.c[4], s.c[5], s.c[6], s.c[7]);
  }
  b.close();
}
