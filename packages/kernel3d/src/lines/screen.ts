import { transformPoint4, type Mat4 } from '@weasel-js/geom/3d';
import { clipAt, depthSpan, type Clip } from '../screen';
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

/** Projects the segment after clipping at the near and far planes, as the vertex shader does. */
function projectSegment(
  v: Float32Array, k: number, m: Mat4, half: { x: number; y: number }, out: { ax: number; ay: number; bx: number; by: number; clippedStart: boolean },
): boolean {
  const from = clipOf(m, v, k);
  const to = clipOf(m, v, k + 3);
  const span = depthSpan(from, to);
  if (!span) return false;
  const a = clipAt(from, to, span[0]);
  const b = clipAt(from, to, span[1]);
  if (!(a[3] > 0 && b[3] > 0)) return false;
  out.clippedStart = span[0] > 0;
  out.ax = a[0] / a[3] * half.x;
  out.ay = a[1] / a[3] * half.y;
  out.bx = b[0] / b[3] * half.x;
  out.by = b[1] / b[3] * half.y;
  return true;
}

function clipOf(m: Mat4, v: Float32Array, k: number): Clip {
  return transformPoint4(m, { x: v[k]!, y: v[k + 1]!, z: v[k + 2]! });
}
