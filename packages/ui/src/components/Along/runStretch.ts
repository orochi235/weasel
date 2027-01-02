import { runPlaceAt, type Point, type RunPast, type TrackLift, type TrackLiftSide, type TrackRun } from '@weasel-js/geom';

interface RunBreak extends TrackLift {
  distance: number;
  lift: boolean;
}

const EMPTY: readonly RunBreak[] = [];

export function runBreaks(run: TrackRun, from: number, to: number, past: RunPast, corners = true): readonly RunBreak[] {
  const continuation = past === 'follow' ? run.continuation : undefined;
  const continued = continuation?.kind === 'periodic' || continuation?.kind === 'stretch';
  const lifts = continued ? continuation.lifts : run.lifts;
  const turns = corners ? (continued ? continuation.corners : run.corners) : undefined;
  if ((!lifts?.length && !turns?.length) || run.length <= 0) return EMPTY;
  const period = continuation?.kind === 'periodic' ? continuation.period * run.length : 0;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const breaks: RunBreak[] = [];
  const collect = (list: readonly TrackLift[] | undefined, lift: boolean): void => {
    for (const entry of list ?? []) {
      const base = entry.f * run.length;
      const first = period > 0 ? Math.ceil((lo - base) / period) : 0;
      const last = period > 0 ? Math.floor((hi - base) / period) : 0;
      for (let lap = first; lap <= last; lap++) {
        const distance = base + lap * period;
        if (distance >= lo && distance <= hi) breaks.push({ ...entry, distance, lift });
      }
    }
  };
  collect(lifts, true);
  collect(turns, false);
  const direction = to < from ? -1 : 1;
  return breaks.sort((a, b) => direction * (a.distance - b.distance));
}

type Visit = (point: Point, distance: number, move: boolean, side?: TrackLiftSide) => void;

/** Visits every break in travel order. A lift starts a new stroke, and a shifted corner visits both headings. */
export function sampleRunStretch(run: TrackRun, from: number, to: number, step: number, shift: number, past: RunPast, visit: Visit): void {
  const breaks = runBreaks(run, from, to, past);
  const arrive = to >= from ? 'before' : 'after';
  const leave = to >= from ? 'after' : 'before';
  const at = (distance: number) => runPlaceAt(run, distance, shift, past).point;
  const atBreak = (entry: RunBreak, side: TrackLiftSide, move: boolean): void => {
    const { point, normal } = side === 'before' ? entry.before : entry.after;
    visit(shift === 0 ? point : { x: point.x + shift * normal.x, y: point.y + shift * normal.y }, entry.distance, move, side);
  };
  let previous = from;
  let i = 0;
  const start = breaks[0];
  if (start?.distance === from) {
    atBreak(start, leave, true);
    i = 1;
  } else visit(at(from), from, true);
  const sampleTo = (end: number): void => {
    const count = Math.ceil(Math.abs(end - previous) / step);
    for (let j = 1; j < count; j++) {
      const distance = previous + (end - previous) * j / count;
      visit(at(distance), distance, false);
    }
  };
  for (; i < breaks.length; i++) {
    const entry = breaks[i]!;
    sampleTo(entry.distance);
    atBreak(entry, arrive, false);
    previous = entry.distance;
    if (previous !== to && (entry.lift || shift !== 0)) atBreak(entry, leave, entry.lift);
  }
  if (previous !== to) {
    sampleTo(to);
    visit(at(to), to, false);
  }
}
