import { CLIP_CUT, CLIP_OPEN, CLIP_WHOLE, type ClipRibbon, type ClipWindow } from '@weasel-js/stroke';
import type { ConvexPolygon } from './coverageEdges';

interface Point { x: number; y: number; length: number }

function clipAt(points: Point[], bound: number, keepAbove: boolean): Point[] {
  const result: Point[] = [];
  const inside = (p: Point) => keepAbove ? p.length >= bound : p.length <= bound;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    if (inside(a)) result.push(a);
    if (inside(a) === inside(b)) continue;
    const t = (bound - a.length) / (b.length - a.length);
    result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, length: bound });
  }
  return result;
}

/** What `ranges` shows of each of the ribbon's triangles, in world. */
export function trimRibbonPolygons(ribbon: ClipRibbon, ranges: ClipWindow['ranges']): ConvexPolygon[] {
  const out: ConvexPolygon[] = [];
  const { mesh, trim } = ribbon;
  const ox = mesh.origin?.x ?? 0, oy = mesh.origin?.y ?? 0;
  const point = (i: number) => ({ x: mesh.vertices[i * 2] + ox, y: mesh.vertices[i * 2 + 1] + oy, length: trim[i * 3] });
  for (const { firstIndex, indexCount, from, to } of ranges) {
    for (let i = firstIndex; i < firstIndex + indexCount; i += 3) {
      const a = mesh.indices[i], b = mesh.indices[i + 1], c = mesh.indices[i + 2];
      const kind = trim[c * 3 + 2];
      const whole = from <= 0 && trim[c * 3 + 1] <= to;
      if ((kind === CLIP_WHOLE && !whole) || (kind === CLIP_CUT && whole)) continue;
      const triangle = [point(a), point(b), point(c)];
      const visible = kind === CLIP_OPEN || kind === CLIP_CUT
        ? clipAt(clipAt(triangle, from, true), to, false)
        : triangle;
      if (visible.length > 2) out.push(visible.flatMap((p) => [p.x, p.y]));
    }
  }
  return out;
}
