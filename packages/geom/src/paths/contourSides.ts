/**
 * Which side of a contour a set of closed contours fills under `'nonzero'`,
 * read by winding numbers rather than by the contour's own orientation, so a
 * separate shape wound the other way is told from a hole.
 */
import { lerp } from '../scalar';
import { splitSegment, type CubicSegment } from './cubicContours';

const MAX_DEPTH = 40;

/** Net signed crossings of the ray from `(px, py)` in +x by one cubic. Only a
 *  piece whose control box holds the point is split; any other piece crosses
 *  the ray as its chord does. */
function crossings(c: CubicSegment['c'], px: number, py: number, depth: number): number {
  const minX = Math.min(c[0], c[2], c[4], c[6]), maxX = Math.max(c[0], c[2], c[4], c[6]);
  if (maxX <= px) return 0;
  const minY = Math.min(c[1], c[3], c[5], c[7]), maxY = Math.max(c[1], c[3], c[5], c[7]);
  if (minY > py || maxY <= py) return 0;
  const a = c[1] > py, b = c[7] > py;
  if (minX > px || depth >= MAX_DEPTH) {
    if (a === b) return 0;
    const x = lerp(c[0], c[6], (py - c[1]) / (c[7] - c[1]));
    return x > px ? (b ? 1 : -1) : 0;
  }
  const [l, r] = splitSegment({ c, line: false }, 0.5);
  return crossings(l.c, px, py, depth + 1) + crossings(r.c, px, py, depth + 1);
}

/** The winding number of `(px, py)` under `contours`, each closed. */
export function windingOf(contours: readonly (readonly CubicSegment[])[], px: number, py: number): number {
  let w = 0;
  for (const segs of contours) for (const s of segs) w += crossings(s.c, px, py, 0);
  return w;
}

/**
 * Which way `contours[i]`'s outside lies: `1` when it is to the right of the
 * contour's direction of travel (y down: `[ty, -tx]` for tangent `t`), `-1`
 * when to the left, by which side of it `contours` leaves unfilled under
 * `'nonzero'`. `null` when neither side or both are unfilled, as for a contour
 * inside the fill or one with no area, or when its longest segment has no
 * tangent at its middle.
 */
export function outsideSide(contours: readonly (readonly CubicSegment[])[], i: number): 1 | -1 | null {
  const segs = contours[i]!;
  let seg: CubicSegment | undefined;
  let longest = 0;
  for (const s of segs) {
    // The control polygon, not the chord: a closed loop drawn as one curve has a chord of 0.
    const len = Math.hypot(s.c[2] - s.c[0], s.c[3] - s.c[1]) + Math.hypot(s.c[4] - s.c[2], s.c[5] - s.c[3])
      + Math.hypot(s.c[6] - s.c[4], s.c[7] - s.c[5]);
    if (len > longest) { longest = len; seg = s; }
  }
  if (!seg) return null;
  const probe = midpointProbe(seg);
  if (!probe) return null;
  const { mx, my, nx, ny } = probe;
  const filled = filledSideAt((d) => windingOf(contours, mx + nx * d, my + ny * d) !== 0, longest * 1e-4);
  return filled === null ? null : filled === 1 ? -1 : 1;
}

function midpointProbe(seg: CubicSegment) {
  const [left] = splitSegment(seg, 0.5);
  const mx = left.c[6], my = left.c[7];
  let tx = mx - left.c[4], ty = my - left.c[5];
  if (tx === 0 && ty === 0) { tx = seg.c[6] - seg.c[0]; ty = seg.c[7] - seg.c[1]; }
  const length = Math.hypot(tx, ty);
  return length > 0 ? { mx, my, nx: ty / length, ny: -tx / length, length } : null;
}

/** Whether every usable midpoint of this contour has empty space on both sides. */
export function contourBordersNoFill(contours: readonly (readonly CubicSegment[])[], i: number): boolean {
  const probes = contours[i].map(midpointProbe);
  return probes.some((p) => p !== null) && probes.every((p) => {
    if (!p) return true;
    const { mx, my, nx, ny, length } = p;
    for (let d = length * 1e-4; d > length * 1e-11; d /= 10) {
      if (windingOf(contours, mx + nx * d, my + ny * d) || windingOf(contours, mx - nx * d, my - ny * d)) return false;
    }
    return true;
  });
}

/**
 * Which of two probes on opposite sides of a point the fill holds alone: `1` for the one `+d` along, `-1` for the
 * one `-d` along, `null` when they agree at every distance tried. Starts at `start` and shrinks tenfold down to a
 * millionth of it, so a boundary nearer than `start` (a thin hole, a shallow wedge's far edge) cannot reach both.
 * An answer stands once the next nearer pair does not reverse it: a farther pair can cross another boundary.
 */
export function filledSideAt(filled: (d: number) => boolean, start: number): 1 | -1 | null {
  let found: 1 | -1 | null = null;
  for (let d = start; d >= start * 1e-6; d /= 10) {
    const plus = filled(d);
    const side = plus === filled(-d) ? null : plus ? 1 : -1;
    if (found !== null && side !== -found) return found;
    if (side !== null) found = side;
  }
  return found;
}
