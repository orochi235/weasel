/** Where edges run along one another, as cuts on each. */
import { derivSeg, type Seg } from '../booleans/contourSegments';
import { crossingsOutsideStretch, sharedStretch } from '../booleans/curveOverlap';
import { boxPairs } from './boxPairs';
import { nearlyParallel } from '../scalar';
import type { Point } from './cubicMath';
import { straightRun, type StraightRun } from './straightCubic';
import type { CubicSegment } from './cubicContours';

type Pt = [number, number];

/** A cut on a segment: where, and the point both cut ends move onto. */
export interface Cut {
  t: number;
  p: Pt;
}

/**
 * Cuts where two edges run along each other: each is cut where the other's
 * ends fall inside it, at that end's own point, so the shared stretch becomes
 * the same piece on both and `mergeRegion` keeps one of it. Crossings outside
 * a shared stretch are cut here, too, so the ordinary search can skip the pair.
 */
export function overlapCuts(
  segs: readonly CubicSegment[], cuts: Cut[][], snap: number, frame?: Point,
): (a: number, b: number) => boolean {
  const runs = segs.map((s) => straightRun(s, frame));
  const shared = straightOverlapCuts(runs, cuts, snap);
  const curves = curvedOverlapCuts(segs, runs, cuts, snap);
  return (a, b) => shared.has(pairKey(a, b, segs.length)) || curves(a, b);
}

const pairKey = (a: number, b: number, n: number) => Math.min(a, b) * n + Math.max(a, b);

/** Where a curve runs along another segment: each is cut at the ends of the stretch they share. */
function curvedOverlapCuts(segs: readonly CubicSegment[], runs: readonly (StraightRun | null)[], cuts: Cut[][], snap: number): (a: number, b: number) => boolean {
  const shared = new Set<number>();
  const n = segs.length;
  if (runs.every(Boolean)) return () => false;
  const boxes = segs.map(({ c, line }) => {
    const xs = line ? [c[0], c[6]] : [c[0], c[2], c[4], c[6]], ys = line ? [c[1], c[7]] : [c[1], c[3], c[5], c[7]];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  });
  for (const [i, j] of boxPairs(boxes, snap)) {
    const a = segs[i]!, b = segs[j]!;
    if (runs[i] && runs[j]) continue;
    const sa = asSeg(a), sb = asSeg(b);
    const stretch = sharedStretch(sa, sb, { x: snap, y: snap });
    if (!stretch) continue;
    for (const end of stretch) {
      const p: Pt = [end.p.x, end.p.y];
      cuts[i]!.push({ t: end.ta, p });
      cuts[j]!.push({ t: end.tb, p });
    }
    for (const { ta, tb, x, y } of crossingsOutsideStretch(sa, sb, stretch)) {
      const da = derivSeg(sa, ta), db = derivSeg(sb, tb);
      if (nearlyParallel(da.x, da.y, db.x, db.y)) continue;
      const p: Pt = [x, y];
      cuts[i].push({ t: ta, p });
      cuts[j].push({ t: tb, p });
    }
    shared.add(pairKey(i, j, n));
  }
  return (a, b) => shared.has(pairKey(a, b, n));
}

/** `seg`'s controls as the points of a segment of its own degree: a line's two ends, a curve's four controls. */
export function asSeg({ c, line }: CubicSegment): Seg {
  return line ? [{ x: c[0], y: c[1] }, { x: c[6], y: c[7] }]
    : [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }, { x: c[4], y: c[5] }, { x: c[6], y: c[7] }];
}

function straightOverlapCuts(runs: readonly (StraightRun | null)[], cuts: Cut[][], snap: number): Set<number> {
  const straight = runs.flatMap((run, i) => run ? [{ run, i }] : []);
  const boxes = straight.map(({ run: { a, b } }) =>
    [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] as const);
  const shared = new Set<number>();
  for (const { run, i } of straight) {
    if (run.stops.length <= 2) continue;
    cuts[i].push(...run.stops);
    for (const { p } of run.stops) cuts[i].push(...cutsAt(run, p));
  }
  for (const [p, q] of boxPairs(boxes, snap)) {
    const { i, run: a } = straight[p], { i: j, run: b } = straight[q];
    if (!overlap(a, b, snap)) continue;
    for (const point of [b.a, b.b, ...b.stops.map(({ p }) => p)]) cuts[i].push(...cutsAt(a, point));
    for (const point of [a.a, a.b, ...a.stops.map(({ p }) => p)]) cuts[j].push(...cutsAt(b, point));
    shared.add(pairKey(i, j, runs.length));
  }
  return shared;
}

const length = ({ a, b }: StraightRun) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function fraction({ a, b }: StraightRun, [x, y]: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
}

function cutsAt(run: StraightRun, p: Pt): Cut[] {
  const f = fraction(run, p);
  return f >= 0 && f <= 1 ? run.at(f).map((t) => ({ t, p })) : [];
}

function overlap(a: StraightRun, b: StraightRun, snap: number): boolean {
  const la = length(a), lb = length(b);
  if (la === 0 || lb === 0) return false;
  const [ref, other, len] = la >= lb ? [a, b, la] as const : [b, a, lb] as const;
  const [x, y] = ref.a, dx = ref.b[0] - x, dy = ref.b[1] - y;
  if ([other.a, other.b].some(([px, py]) => Math.abs((px - x) * dy - (py - y) * dx) > snap * len)) return false;
  const first = fraction(ref, other.a), last = fraction(ref, other.b);
  return (Math.min(1, Math.max(first, last)) - Math.max(0, Math.min(first, last))) * len > snap;
}
