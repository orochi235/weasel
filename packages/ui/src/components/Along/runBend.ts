import { clamp, measurePath, runPlaceAt, type PathStation, type PathTrackShape, type Point, type TrackRun } from '@weasel-js/geom';
import { pathThrough } from '../../pathThrough';

/** Which way a run bends at `g`: `1` toward its items' up, `-1` away from it, `0` where it runs straight. Past either
 *  end it reads the run carried on as an item placed there follows it: round an arc, straight off an open path. */
export function bendAt(run: TrackRun, g: number): -1 | 0 | 1 {
  const on = g >= 0 && g <= 1;
  const a = on ? clamp(g - 0.01, 0, 1) : g - 0.01;
  const b = on ? clamp(g + 0.01, 0, 1) : g + 0.01;
  if (a === b) return 0;
  const open = { open: !on };
  const pa = run.at(a, open).point;
  const pb = run.at(b, open).point;
  const { point: pm, normal } = run.at((a + b) / 2, open);
  const toward = ((pa.x + pb.x) / 2 - pm.x) * normal.x + ((pa.y + pb.y) / 2 - pm.y) * normal.y;
  if (Math.abs(toward) <= 1e-6 * Math.hypot(pb.x - pa.x, pb.y - pa.y)) return 0;
  return toward > 0 ? 1 : -1;
}

/** Which of its own sides an item drawn at `g` along `run` turns to the inside of the bend there, the half turn that
 *  keeps it upright counted: `'bottom'` where the run runs straight. An item partly past an end is read where it is
 *  drawn, on the run carried on. */
export function insideOf(run: TrackRun, g: number, past: 'extend' | 'follow' | 'hold' = 'follow'): 'top' | 'bottom' {
  if (past === 'extend' && (g < 0 || g > 1)) return 'bottom';
  const bend = bendAt(run, g);
  return bend * (run.at(g, { open: true }).turned ? -1 : 1) > 0 ? 'top' : 'bottom';
}

/** SVG path data for the stretch `from..to` px along `run`, moved `shift` px along its items' up: a polyline a point
 *  every 4 px or so, since a stretch moved off a curve is no longer the curve's own kind. */
export function runStretchD(run: TrackRun, from: number, to: number, shift = 0): string {
  const { shape } = run;
  const measure = shape.kind === 'path' && 'path' in shape ? measurePath((shape as PathTrackShape).path) : null;
  const start = run.toShape(0);
  const span = run.toShape(1) - start;
  const forward = (to >= from) === (span > 0);
  const lifts = span === 0 || !measure ? [] : measure.breaks.filter((station) => station.lift).map((station) => ({
    at: ((station.s / measure.length - start) / span) * run.length,
    arrive: forward ? station.before : station.after,
    leave: forward ? station.after : station.before,
  })).filter(({ at }) => at >= Math.min(from, to) && at <= Math.max(from, to));
  if (!forward) lifts.reverse();

  const parts: string[] = [];
  const shifted = ({ point, tangent }: PathStation) => {
    const side = run.flipped ? -shift : shift;
    return { x: point.x + side * tangent.y, y: point.y - side * tangent.x };
  };
  const pointAt = (distance: number) => runPlaceAt(run, distance, shift, 'follow').point;
  let at = from;
  let first = pointAt(from);
  for (const lift of lifts) {
    if (at !== lift.at) parts.push(sampleStretch(at, lift.at, first, shifted(lift.arrive), pointAt));
    at = lift.at;
    first = shifted(lift.leave);
  }
  if (at !== to || parts.length === 0) parts.push(sampleStretch(at, to, first, pointAt(to), pointAt));
  return parts.join(' ');
}

function sampleStretch(
  from: number,
  to: number,
  first: Point,
  last: Point,
  pointAt: (distance: number) => Point,
): string {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 4));
  const points = [first];
  for (let i = 1; i < steps; i++) points.push(pointAt(from + ((to - from) * i) / steps));
  if (from !== to) points.push(last);
  return pathThrough(points);
}
