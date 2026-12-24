/** Sampling a run of anchors for a refit. */
import type { PenAnchor } from './anchors';
import { cubicPointAt, type Point } from './cubicMath';

const CUBIC_SAMPLES = 12;
const MAX_LINE_SAMPLES = 8;

/** Points along the anchors from index `from` to `to` (mod length), both
 *  anchors included, and where each is: an anchor's index, or part way on to the next. */
export function sampleRun(sub: PenAnchor[], from: number, to: number, tol: number): { pts: Point[]; at: number[] } {
  const n = sub.length;
  const pts: Point[] = [{ x: sub[from % n].x, y: sub[from % n].y }];
  const at = [from];
  const add = (p: Point, station: number) => {
    const last = pts[pts.length - 1];
    if (p.x === last.x && p.y === last.y) return;
    pts.push(p);
    at.push(station);
  };
  for (let i = from; i < to; i++) {
    const a = sub[i % n];
    const b = sub[(i + 1) % n];
    if (!a.outHandle && !b.inHandle) {
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.min(MAX_LINE_SAMPLES, Math.max(1, Math.floor(len / (4 * tol))));
      for (let k = 1; k <= steps; k++) add({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }, i + k / steps);
    } else {
      const c1 = a.outHandle ?? a;
      const c2 = b.inHandle ?? b;
      for (let k = 1; k <= CUBIC_SAMPLES; k++) add(cubicPointAt(a, c1, c2, b, k / CUBIC_SAMPLES), i + k / CUBIC_SAMPLES);
    }
  }
  return { pts, at };
}
