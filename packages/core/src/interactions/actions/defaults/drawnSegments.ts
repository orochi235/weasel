import {
  anchorsToPath, cornerCuts, hasCorners, isStraightSegment, lerp, pathToAnchors, segmentAt, splitCubicPoints,
  withinPxRadius, type AnchorSet, type PenAnchor, type PolygonPath, type SegmentHit,
} from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';

function trim(a: PenAnchor, b: PenAnchor, start: number, end: number): PenAnchor[] {
  if (isStraightSegment(a, b)) {
    return [
      { x: lerp(a.x, b.x, start), y: lerp(a.y, b.y, start) },
      { x: lerp(a.x, b.x, end), y: lerp(a.y, b.y, end) },
    ];
  }
  const { left } = splitCubicPoints(a, a.outHandle ?? a, b.inHandle ?? b, b, end);
  const { right: [from, outHandle, inHandle, to] } = splitCubicPoints(...left, start / end);
  return [{ ...from, outHandle }, { ...to, inHandle }];
}

const trimmedSegments = createPart((path: PolygonPath) => {
  const cuts = new Map(cornerCuts(path).map((cut) => [cut.index, cut]));
  if (cuts.size === 0) return null;
  const { anchors, closed } = pathToAnchors(path);
  const spans: {
    sub: number; segIdx: number; start: number; end: number; a: PenAnchor; b: PenAnchor;
  }[] = [];
  const runs: PenAnchor[][] = [];
  let flat = 0;
  anchors.forEach((points, sub) => {
    const count = closed[sub] ? points.length : points.length - 1;
    for (let segIdx = 0; segIdx < count; segIdx++) {
      const next = (segIdx + 1) % points.length;
      const start = cuts.get(flat + segIdx)?.endT ?? 0;
      const end = cuts.get(flat + next)?.startT ?? 1;
      if (end <= start) continue;
      const a = points[segIdx]!, b = points[next]!;
      spans.push({ sub, segIdx, start, end, a, b });
      runs.push(trim(a, b, start, end));
    }
    flat += points.length;
  });
  const open = runs.map(() => false);
  return { spans, set: { anchors: runs, closed: open } as AnchorSet, outline: anchorsToPath(runs, open) };
});

/** The outline portions a segment gesture can edit. */
export function drawnSegmentOutline(path: PolygonPath): PolygonPath {
  return (hasCorners(path) ? trimmedSegments(path)?.outline : undefined) ?? path;
}

export function drawnSegmentAt(
  path: PolygonPath, x: number, y: number, options: Parameters<typeof segmentAt>[3],
): SegmentHit | null {
  const drawn = hasCorners(path) ? trimmedSegments(path) : null;
  if (!drawn) return segmentAt(pathToAnchors(path) as AnchorSet, x, y, options);
  const hit = segmentAt(drawn.set, x, y, { ...options, includeNearEnds: true });
  if (!hit) return null;
  const { sub, segIdx, start, end, a, b } = drawn.spans[hit.sub]!;
  const { scale = { x: 1, y: 1 }, anchorTolerancePx = options.tolerancePx } = options;
  if (!options.includeNearEnds && (withinPxRadius(x - a.x, y - a.y, anchorTolerancePx, scale)
    || withinPxRadius(x - b.x, y - b.y, anchorTolerancePx, scale))) return null;
  return { sub, segIdx, t: lerp(start, end, hit.t), x: hit.x, y: hit.y };
}
