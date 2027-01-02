import { runPlaceAt, type Point, type RunPast, type TrackLiftSide, type TrackRun } from '@weasel-js/geom';
import { pathThrough } from '../../pathThrough';
import type { RunPlacement } from './useRunScroll';
import { runBreaks, sampleRunStretch } from './runStretch';

export const TEXT_PATH_STEP = 3;

type MapPoint = (point: Point) => Point;

function sampleHalf(run: TrackRun, d: number, end: number, shift: number, past: RunPast, toCopy: MapPoint) {
  const strokes: Point[][] = [];
  let points: Point[] = [];
  let length = 0;
  sampleRunStretch(run, d, end, TEXT_PATH_STEP, shift, past, (sample, _, move) => {
    const point = toCopy(sample);
    if (move) {
      points = [];
      strokes.push(points);
    } else {
      const last = points[points.length - 1]!;
      length += Math.hypot(point.x - last.x, point.y - last.y);
    }
    points.push(point);
  });
  return { strokes, length };
}

/** Returns the copy's path and the distance along it to the sampled baseline center. */
export function textPathOf(run: TrackRun, d: number, shift: number, past: RunPast, toCopy: MapPoint, reach: number, half: number) {
  const center = toCopy(runPlaceAt(run, d, shift, past).point);
  const side = (sign: number) => {
    let span = reach;
    let sampled = sampleHalf(run, d, d + sign * span, shift, past, toCopy);
    for (let attempt = 0; sampled.length < half && attempt < 3; attempt++) {
      span *= 2;
      const next = sampleHalf(run, d, d + sign * span, shift, past, toCopy);
      if (next.length <= sampled.length) break;
      sampled = next;
    }
    return sampled;
  };
  const before = side(-1);
  const after = side(1);
  const reversed = (after.strokes[0]?.[1]?.x ?? center.x) < (before.strokes[0]?.[1]?.x ?? center.x);
  const [start, end] = reversed ? [after, before] : [before, after];
  start.strokes.reverse();
  for (const stroke of start.strokes) stroke.reverse();
  const middle = start.strokes.at(-1)!;
  const atCenter = runBreaks(run, d, d, past)[0];
  const first = end.strokes[0]!;
  const shiftedCorner = atCenter?.lift === false && shift !== 0;
  const joined = middle[middle.length - 1]!;
  const cornerLength = shiftedCorner ? Math.hypot(first[0]!.x - joined.x, first[0]!.y - joined.y) : 0;
  if (!atCenter?.lift) {
    for (let i = shiftedCorner ? 0 : 1; i < first.length; i++) middle.push(first[i]!);
  }
  const last = atCenter?.lift ? end.strokes : end.strokes.slice(1);
  return { path: start.strokes.map(pathThrough).join('') + last.map(pathThrough).join(''), offset: start.length + cornerLength / 2 };
}

/** Project onto the item's own stretch so a nearby crossing cannot change the branch. */
export function baselineStation(run: TrackRun, base: Point, place: RunPlacement, past: 'extend' | 'follow'): { f: number; side?: TrackLiftSide } {
  const start = place.center - place.length / 2;
  let last: Point = base;
  let lastAt = start;
  let lastSide: TrackLiftSide | undefined;
  let best = place.center;
  let bestSide: TrackLiftSide | undefined;
  let distance = Infinity;
  sampleRunStretch(run, start, place.center + place.length / 2, TEXT_PATH_STEP, 0, past, (point, at, move, side) => {
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    const square = dx * dx + dy * dy;
    const fraction = move || square === 0 ? 1 : Math.max(0, Math.min(1, ((base.x - last.x) * dx + (base.y - last.y) * dy) / square));
    const error = Math.hypot(base.x - point.x + (1 - fraction) * dx, base.y - point.y + (1 - fraction) * dy);
    const candidate = at - (at - lastAt) * (1 - fraction);
    if (error < distance || (error === distance && Math.abs(candidate - place.center) < Math.abs(best - place.center))) {
      distance = error;
      best = candidate;
      bestSide = fraction === 0 ? lastSide : fraction === 1 ? side : undefined;
    }
    last = point;
    lastAt = at;
    lastSide = side;
  });
  return { f: run.length > 0 ? best / run.length : 0, ...(bestSide === undefined ? {} : { side: bestSide }) };
}
