import { pathCrossings } from '../intersect/pathCrossings';
import { fillsOpenSubpaths } from '../openFill';
import type { Path } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { joinPaths } from '../paths/pathOrigin';
import { evalSeg, subSeg, type Seg } from './contourSegments';
import { parseContours, parseSubpaths, type Subpath } from './contours';
import { pathIntersect } from './ops';
import { pieceWriter } from './splitBySegment';

function openInside(path: Path, clip: Path, input: ReturnType<typeof parseSubpaths>): { runs: Subpath[]; whole: boolean } {
  const writeClip = pieceWriter(clip);
  const boundary = writeClip(parseContours(clip).map((segs) => ({ segs, closed: true })));
  const stops = new Map<string, number[]>();
  for (const { a, b } of pathCrossings([path, boundary], { self: false })) {
    const source = a.path === 0 ? a : b;
    if (source.t <= 0 || source.t >= 1) continue;
    const key = `${source.sub},${source.index}`;
    let times = stops.get(key);
    if (!times) stops.set(key, times = []);
    times.push(source.t);
  }

  const runs: Subpath[] = [];
  let whole = true;
  for (const sub of input) {
    let run: Seg[] = [];
    for (const [index, seg] of sub.segs.entries()) {
      const times = stops.get(`${sub.index},${index}`);
      times?.sort((a, b) => a - b);
      let from = 0;
      for (const to of times === undefined ? [1] : [...times, 1]) {
        if (to <= from) continue;
        const at = evalSeg(seg, (from + to) / 2);
        if (pathContainsPoint(clip, at.x, at.y)) {
          const part = from === 0 && to === 1 ? seg : subSeg(seg, from, to, evalSeg(seg, from), evalSeg(seg, to));
          if (part !== null) run.push(part);
        } else {
          whole = false;
          if (run.length) runs.push({ segs: run, closed: false });
          run = [];
        }
        from = to;
      }
    }
    if (run.length) runs.push({ segs: run, closed: false });
  }
  return { runs, whole };
}

/** Clip filled contours by area and retain the stretches of unfilled open contours inside the mask. */
export function clipPathOutline(path: Path, clip: Path): Path {
  if (path.kind === 'rect' || fillsOpenSubpaths(path)) return pathIntersect(path, clip);
  const subpaths = parseSubpaths(path, false, undefined, true);
  const open = subpaths.filter((sub) => !sub.closed);
  if (open.length === 0) return pathIntersect(path, clip);

  const { runs, whole } = openInside(path, clip, open);
  const hasClosed = subpaths.some((sub) => sub.closed);
  if (whole && !hasClosed) return path;
  const outline = { ...pieceWriter(path)(runs), openFill: 'none' as const };
  return hasClosed ? joinPaths([pathIntersect(path, clip), outline]) : outline;
}
