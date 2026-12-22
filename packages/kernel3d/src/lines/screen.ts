/**
 * The lengths a line's head is laid out by, measured on screen once a frame. A vertex shader sees one segment, and a
 * head is capped by the length of the visible piece that ends at its tip.
 */
import { lerp } from '@weasel-js/geom';
import type { Mat4 } from '@weasel-js/geom/3d';
import { LINE_FLOATS, LINE_SHAPE, STARTS_SEGMENT, flagsAt, runEndAt } from './pack';

/** Floats per vertex that {@link writeScreenLengths} writes. */
export const SCREEN_FLOATS = 3;

/**
 * Writes, for each vertex of `vertices` as `packLines` lays them out, three floats into `out`: its run's length on
 * screen from the last near-plane crossing to the tip, then the segment's end and start distances back from the
 * tip, all in pixels. Earlier pieces have zeroes. `half` is half the viewport in pixels. One segment's start
 * and the next one's end share an offset within the tip piece, and the last segment ends at exactly 0. A run with no head reads none of them, so its floats are left as they were. Returns how many runs it
 * measured.
 */
export function writeScreenLengths(
  vertices: Float32Array, vp: Mat4, half: { x: number; y: number }, out: Float32Array,
): number {
  const count = vertices.length / LINE_FLOATS;
  let measured = 0;
  for (let first = 0, end = 0; first < count; first = end) {
    end = runEndAt(vertices, first);
    if (writeRunScreenLengths(vertices, first, end, vp, half, out)) measured++;
  }
  return measured;
}

/** {@link writeScreenLengths} for the run from vertex `first` to before `end`; false, writing nothing, if it has no
 *  head. */
export function writeRunScreenLengths(
  vertices: Float32Array, first: number, end: number, vp: Mat4, half: { x: number; y: number }, out: Float32Array,
): boolean {
  const shape = first * LINE_FLOATS + LINE_SHAPE;
  if (!(vertices[shape + 1]! > 0 && vertices[shape + 2]! > 0)) return false;
  // Each segment's length, parked on its first vertex until the run's whole length is known.
  let tipPiece = first;
  const clipped = { start: false };
  for (let v = first; v < end; v++) {
    if (!(flagsAt(vertices, v) & STARTS_SEGMENT)) continue;
    out[v * SCREEN_FLOATS] = segmentPx(vertices, v * LINE_FLOATS, vp, half, clipped);
    if (clipped.start) tipPiece = v;
  }
  out.fill(0, first * SCREEN_FLOATS, tipPiece * SCREEN_FLOATS);
  let fromEnd = 0;
  let segmentEnd = end;
  for (let v = end - 1; v >= tipPiece; v--) {
    if (!(flagsAt(vertices, v) & STARTS_SEGMENT)) continue;
    const fromStart = fromEnd + out[v * SCREEN_FLOATS]!;
    for (let i = v; i < segmentEnd; i++) {
      out[i * SCREEN_FLOATS + 1] = fromEnd;
      out[i * SCREEN_FLOATS + 2] = fromStart;
    }
    fromEnd = fromStart;
    segmentEnd = v;
  }
  for (let v = tipPiece; v < end; v++) out[v * SCREEN_FLOATS] = fromEnd;
  return true;
}

/** The length on screen of the segment the vertex at float `k` carries, cut at the near plane. */
function segmentPx(
  v: Float32Array, k: number, m: Mat4, half: { x: number; y: number }, clipped: { start: boolean },
): number {
  const ax = v[k]!, ay = v[k + 1]!, az = v[k + 2]!;
  const bx = v[k + 3]!, by = v[k + 4]!, bz = v[k + 5]!;
  let x0 = m[0]! * ax + m[4]! * ay + m[8]! * az + m[12]!;
  let y0 = m[1]! * ax + m[5]! * ay + m[9]! * az + m[13]!;
  const z0 = m[2]! * ax + m[6]! * ay + m[10]! * az + m[14]!;
  let w0 = m[3]! * ax + m[7]! * ay + m[11]! * az + m[15]!;
  let x1 = m[0]! * bx + m[4]! * by + m[8]! * bz + m[12]!;
  let y1 = m[1]! * bx + m[5]! * by + m[9]! * bz + m[13]!;
  const z1 = m[2]! * bx + m[6]! * by + m[10]! * bz + m[14]!;
  let w1 = m[3]! * bx + m[7]! * by + m[11]! * bz + m[15]!;
  const na = z0 + w0;
  const nb = z1 + w1;
  clipped.start = na < 0;
  if (na < 0 && nb < 0) return 0;
  // The end past the near plane moves to where the segment crosses it, as the shader cuts it.
  if (na < 0 || nb < 0) {
    const t = na / (na - nb);
    const cx = lerp(x0, x1, t), cy = lerp(y0, y1, t), cw = lerp(w0, w1, t);
    if (na < 0) { x0 = cx; y0 = cy; w0 = cw; } else { x1 = cx; y1 = cy; w1 = cw; }
  }
  if (!(w0 > 0 && w1 > 0)) return 0;
  return Math.hypot((x1 / w1 - x0 / w0) * half.x, (y1 / w1 - y0 / w0) * half.y);
}
