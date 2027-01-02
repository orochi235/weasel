import { clamp, type Point, type TrackRun } from '@weasel-js/geom';
import { pathThrough } from '../../pathThrough';
import { runBreaks, sampleRunStretch } from './runStretch';

/** Which way a run bends at `g`: `1` toward its items' up, `-1` away from it, `0` where it runs straight. Past either
 *  end it reads the run carried on as an item placed there follows it: round an arc, straight off an open path. */
export function bendAt(run: TrackRun, g: number): -1 | 0 | 1 {
  const on = g >= 0 && g <= 1;
  let a = on ? clamp(g - 0.01, 0, 1) : g - 0.01;
  let b = on ? clamp(g + 0.01, 0, 1) : g + 0.01;
  let pa: Point | undefined;
  let pb: Point | undefined;
  const center = g * run.length;
  for (const lift of runBreaks(run, a * run.length, b * run.length, 'follow', false)) {
    if (lift.distance < center) {
      a = lift.distance / run.length;
      pa = lift.after.point;
    } else {
      b = lift.distance / run.length;
      pb = lift.before.point;
      break;
    }
  }
  if (a === b) return 0;
  const open = { open: !on };
  pa ??= run.at(a, open).point;
  pb ??= run.at(b, open).point;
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
  const strokes: Point[][] = [];
  let points: Point[] = [];
  sampleRunStretch(run, from, to, 4, shift, 'follow', (point, _, move) => {
    if (move) {
      points = [];
      strokes.push(points);
    }
    points.push(point);
  });
  return strokes.map(pathThrough).join(' ');
}
