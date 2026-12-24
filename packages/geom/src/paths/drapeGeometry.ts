import type { AnchorSet } from './anchorEdits';
import { anchorsToPath } from './anchorWrite';
import { cornerContourGeometry, type CornerCut } from './corners';
import { paramAtLength, pointAt, segLength, type Seg } from './cornerSegments';
import type { Point } from './cubicMath';
import { lerp } from '../scalar';

type Sampler = (t: number) => Point;

/** A segment as drawn between its anchors' cuts: the outgoing half-cut, the trimmed run, and the incoming half-cut, each
 *  sampled from 0 to 1. `span` is where the run starts and ends in the bare segment's parameter. */
export interface DrawnSegment {
  parts: [Sampler, Sampler, Sampler];
  span: [number, number];
}

function cutSamplers(cut: Pick<CornerCut, 'start' | 'pieces'> | null, anchor: Point): [Sampler, Sampler] {
  if (!cut || cut.pieces.length === 0) return [() => anchor, () => anchor];
  let pen = cut.start;
  let total = 0;
  const pieces = cut.pieces.map((piece) => {
    const seg: Seg = piece.kind === 'line'
      ? { line: true, p0: pen, c1: pen, c2: piece.to, p3: piece.to }
      : { line: false, p0: pen, c1: piece.c1, c2: piece.c2, p3: piece.to };
    const from = total;
    total += segLength(seg);
    pen = piece.to;
    return { seg, from, to: total };
  });
  const at = (fraction: number): Point => {
    const length = fraction * total;
    const piece = pieces.find(({ to }) => length <= to) ?? pieces.at(-1)!;
    return pointAt(piece.seg, paramAtLength(piece.seg, length - piece.from));
  };
  return [(t) => at(t / 2), (t) => at((t + 1) / 2)];
}

/** Every segment of `set` as its corners leave it, or null when it has none. */
export function drapeGeometry(set: AnchorSet): DrawnSegment[][] | null {
  if (!set.anchors.some((sub) => sub.some((anchor) => (anchor.corner?.radius ?? 0) > 0))) return null;
  const contours = cornerContourGeometry(anchorsToPath(set.anchors, set.closed));
  let contour = 0;
  return set.anchors.map((sub) => {
    if (sub.length === 0) return [];
    const { anchors, runs, corners, closingAlias } = contours[contour++]!;
    const halves = anchors.map((anchor, i) => cutSamplers(corners[i] ?? null, anchor));
    const segments: DrawnSegment[] = runs.map(({ seg, span }, i) => {
      const next = (i + 1) % anchors.length;
      return { parts: [halves[i]![1], (t) => pointAt(seg, lerp(span[0], span[1], t)), halves[next]![0]], span };
    });
    if (closingAlias) {
      const atSeam = () => halves[0]![0](1);
      segments.push({ parts: [atSeam, atSeam, atSeam], span: [0, 1] });
    }
    return segments;
  });
}
