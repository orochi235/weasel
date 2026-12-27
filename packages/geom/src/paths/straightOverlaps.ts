/** Where edges run along one another, as cuts on each. */
import type { Seg } from '../booleans/contourSegments';
import { sharedStretch } from '../booleans/curveOverlap';
import { boxPairs } from './boxPairs';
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
 * the same piece on both and `mergeRegion` keeps one of it. Answers whether
 * two given segments share a stretch with a curve among them, a pair whose
 * crossings along it are no crossings at all.
 */
export function overlapCuts(segs: readonly CubicSegment[], cuts: Cut[][], snap: number): (a: number, b: number) => boolean {
  straightOverlapCuts(segs, cuts, snap);
  return curvedOverlapCuts(segs, cuts, snap);
}

/** Where a curve runs along another segment: each is cut at the ends of the stretch they share. */
function curvedOverlapCuts(segs: readonly CubicSegment[], cuts: Cut[][], snap: number): (a: number, b: number) => boolean {
  const shared = new Set<number>();
  const n = segs.length;
  if (segs.every((s) => s.line)) return () => false;
  const boxes = segs.map(({ c, line }) => {
    const xs = line ? [c[0], c[6]] : [c[0], c[2], c[4], c[6]], ys = line ? [c[1], c[7]] : [c[1], c[3], c[5], c[7]];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  });
  for (const [i, j] of boxPairs(boxes, snap)) {
    const a = segs[i]!, b = segs[j]!;
    if (a.line && b.line) continue;
    const stretch = sharedStretch(asSeg(a), asSeg(b), { x: snap, y: snap });
    if (!stretch) continue;
    for (const end of stretch) {
      const p: Pt = [end.p.x, end.p.y];
      cuts[i]!.push({ t: end.ta, p });
      cuts[j]!.push({ t: end.tb, p });
    }
    shared.add(Math.min(i, j) * n + Math.max(i, j));
  }
  return (a, b) => shared.has(Math.min(a, b) * n + Math.max(a, b));
}

/** `seg`'s controls as the points of a segment of its own degree: a line's two ends, a curve's four controls. */
export function asSeg({ c, line }: CubicSegment): Seg {
  return line ? [{ x: c[0], y: c[1] }, { x: c[6], y: c[7] }]
    : [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }, { x: c[4], y: c[5] }, { x: c[6], y: c[7] }];
}

function straightOverlapCuts(segs: readonly CubicSegment[], cuts: Cut[][], snap: number): void {
  const straight = segs.flatMap((s, i) => (s.line ? [i] : []));
  // A pair `endsAlong` cuts comes within `snap`: the longer edge's line holds both, and each overlaps the other along it.
  const boxes = straight.map((i) => {
    const c = segs[i]!.c;
    return [Math.min(c[0], c[6]), Math.min(c[1], c[7]), Math.max(c[0], c[6]), Math.max(c[1], c[7])] as const;
  });
  for (const [p, q] of boxPairs(boxes, snap)) {
    const i = straight[p]!,
      j = straight[q]!;
    const a = segs[i]!,
      b = segs[j]!;
    // Measured against the longer edge both ways: a short edge's line, run out over a long one, strays by its tilt.
    const ref = length2(a) >= length2(b) ? a : b;
    const onA = endsAlong(a, b, ref, snap);
    if (!onA) continue;
    const onB = endsAlong(b, a, ref, snap);
    if (!onB) continue;
    cuts[i]!.push(...onA);
    cuts[j]!.push(...onB);
  }
}

const length2 = (s: CubicSegment): number => (s.c[6] - s.c[0]) ** 2 + (s.c[7] - s.c[1]) ** 2;

/** Where `b`'s ends fall inside straight edge `a`, when both lie on `ref`'s line within `snap` and overlap by more. */
function endsAlong(a: CubicSegment, b: CubicSegment, ref: CubicSegment, snap: number): Cut[] | null {
  const [rx, ry] = [ref.c[0], ref.c[1]];
  const rdx = ref.c[6] - rx,
    rdy = ref.c[7] - ry;
  const rlen = Math.hypot(rdx, rdy);
  const [ax, ay] = [a.c[0], a.c[1]];
  const dx = a.c[6] - ax,
    dy = a.c[7] - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0 || rlen === 0) return null;
  const ends: Pt[] = [[b.c[0], b.c[1]], [b.c[6], b.c[7]]];
  const t: number[] = [];
  for (const [x, y] of [...ends, [a.c[0], a.c[1]], [a.c[6], a.c[7]]] as Pt[]) {
    if (Math.abs((x - rx) * rdy - (y - ry) * rdx) / rlen > snap) return null;
  }
  for (const [x, y] of ends) t.push(((x - ax) * dx + (y - ay) * dy) / len2);
  if ((Math.min(1, Math.max(t[0]!, t[1]!)) - Math.max(0, Math.min(t[0]!, t[1]!))) * Math.sqrt(len2) <= snap) return null;
  return ends.map((p, k) => ({ t: t[k]!, p }));
}
