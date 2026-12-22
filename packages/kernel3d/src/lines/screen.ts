import { lerp } from '@weasel-js/geom';
import type { Mat4 } from '@weasel-js/geom/3d';
import { layoutLine } from './head';
import { LINE_FLOATS, LINE_SHAPE, STARTS_SEGMENT, flagsAt, runEndAt } from './pack';

/** Head length, segment end and start offsets, and head base and shaft cutoff offsets, all in screen pixels. */
export const SCREEN_FLOATS = 5;

/** Measures the visible tip piece of each headed run. Offsets follow the path back from exactly zero at the tip. */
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
  const segments: ScreenSegment[] = [];
  const projection = { ax: 0, ay: 0, bx: 0, by: 0, clippedStart: false };
  let segmentEnd = end;
  let runPx = 0;
  let reach = 0;
  let tipX = 0;
  let tipY = 0;
  for (let v = end - 1; v >= first; v--) {
    if (!(flagsAt(vertices, v) & STARTS_SEGMENT)) continue;
    if (!projectSegment(vertices, v * LINE_FLOATS, vp, half, projection)) break;
    const { ax, ay, bx, by, clippedStart } = projection;
    if (segments.length === 0) {
      tipX = bx;
      tipY = by;
    }
    const length = Math.hypot(ax - bx, ay - by);
    const radius = Math.hypot(ax - tipX, ay - tipY);
    segments.push({ first: v, end: segmentEnd, offset: runPx, length, radius,
      ax: ax - tipX, ay: ay - tipY, bx: bx - tipX, by: by - tipY });
    runPx += length;
    reach = Math.max(reach, radius);
    segmentEnd = v;
    if (clippedStart) break;
  }
  out.fill(0, first * SCREEN_FLOATS, segmentEnd * SCREEN_FLOATS);
  const maxShare = vertices[shape + 2]!;
  const aspect = vertices[shape + 3]!;
  const { headLen, cutPx } = layoutLine(vertices[shape]!, Math.min(runPx, reach / maxShare), {
    lenRatio: vertices[shape + 1]!, maxShare, aspect,
  });
  const base = firstCrossing(segments, Math.min(headLen, reach));
  const cut = firstCrossing(segments, cutPx);
  const cutOffset = insideHead(base, cut, headLen * aspect) ? cut.offset : base.offset;
  for (const segment of segments) {
    for (let i = segment.first; i < segment.end; i++) {
      const k = i * SCREEN_FLOATS;
      out[k] = headLen;
      out[k + 1] = segment.offset;
      out[k + 2] = segment.offset + segment.length;
      out[k + 3] = base.offset;
      out[k + 4] = cutOffset;
    }
  }
  return true;
}

interface ScreenSegment {
  first: number;
  end: number;
  offset: number;
  length: number;
  radius: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

function firstCrossing(segments: ScreenSegment[], radius: number) {
  if (radius > 0) {
    for (const { ax, ay, bx, by, radius: startRadius, length, offset } of segments) {
      if (startRadius < radius || length === 0) continue;
      // The walk starts inside the circle, so its first exit uses the larger root.
      const dx = (ax - bx) / length, dy = (ay - by) / length;
      const along = bx * dx + by * dy;
      const across = bx * dy - by * dx;
      const step = Math.min(length, Math.max(0, Math.sqrt(Math.max(0, radius ** 2 - across ** 2)) - along));
      return { x: bx + step * dx, y: by + step * dy, offset: offset + step };
    }
  }
  return { x: 0, y: 0, offset: 0 };
}

function insideHead(base: { x: number; y: number }, cut: { x: number; y: number }, half: number): boolean {
  const length = Math.hypot(base.x, base.y);
  if (length === 0) return false;
  const x = base.x / length, y = base.y / length;
  const along = cut.x * x + cut.y * y;
  return along >= 0 && along <= length && Math.abs(cut.x * y - cut.y * x) <= half * (along / length);
}

/** Projects the segment after clipping at the near plane, as the vertex shader does. */
function projectSegment(
  v: Float32Array, k: number, m: Mat4, half: { x: number; y: number }, out: { ax: number; ay: number; bx: number; by: number; clippedStart: boolean },
): boolean {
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
  out.clippedStart = na < 0;
  if (na < 0 && nb < 0) return false;
  // The end past the near plane moves to where the segment crosses it, as the shader cuts it.
  if (na < 0 || nb < 0) {
    const t = na / (na - nb);
    const cx = lerp(x0, x1, t), cy = lerp(y0, y1, t), cw = lerp(w0, w1, t);
    if (na < 0) { x0 = cx; y0 = cy; w0 = cw; } else { x1 = cx; y1 = cy; w1 = cw; }
  }
  if (!(w0 > 0 && w1 > 0)) return false;
  out.ax = x0 / w0 * half.x;
  out.ay = y0 / w0 * half.y;
  out.bx = x1 / w1 * half.x;
  out.by = y1 / w1 * half.y;
  return true;
}
