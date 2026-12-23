/** Where straight edges run along one another, as cuts on each. */
import { boxPairs } from './boxPairs';
import type { CubicSegment } from './cubicContours';

type Pt = [number, number];

/** A cut on a segment: where, and the point both cut ends move onto. */
export interface Cut {
  t: number;
  p: Pt;
}

/**
 * Cuts where two straight edges run along each other: each is cut where the
 * other's ends fall inside it, at that end's own point, so the shared stretch
 * becomes the same piece on both and `mergeRegion` keeps one of it.
 */
export function overlapCuts(segs: readonly CubicSegment[], cuts: Cut[][], snap: number): void {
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
