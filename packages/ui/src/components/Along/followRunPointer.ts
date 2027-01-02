import { lerp, runPlaceAt, type Point, type TrackRun } from '@weasel-js/geom';

// Project each part of the move from the previous foot, so an intersection cannot
// replace that foot with a closer point a long way down the path.
export function followRunPointer(run: TrackRun, from: Point, to: Point, at: number): number {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    at = localFoot(run, lerp(from.x, to.x, t), lerp(from.y, to.y, t), at);
  }
  return at;
}

function localFoot(run: TrackRun, x: number, y: number, at: number): number {
  const past = run.closed ? 'follow' : 'extend';
  const error = (s: number): number => {
    const { point } = runPlaceAt(run, s, 0, past);
    return (point.x - x) ** 2 + (point.y - y) ** 2;
  };
  let best = error(at);
  // Descend in station order, refining the foot below a CSS pixel.
  for (let step = 1; step >= 1 / 64; ) {
    const left = error(at - step);
    const right = error(at + step);
    if (left < best && left <= right) {
      at -= step;
      best = left;
    } else if (right < best) {
      at += step;
      best = right;
    } else step /= 2;
  }
  return at;
}
