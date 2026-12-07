import { rectsOverlap } from '@weasel-js/geom';
import type { Rect } from '../surface/rect';

/** Every surface's annotation tiles: the ones that share its `over` buffer and clear their own rects in it. */
const tilesBySurface = new WeakMap<object, Set<string>>();

/** The annotation tiles registered on `surface`, a live set. */
export function annotationTilesOf(surface: object): Set<string> {
  let tiles = tilesBySurface.get(surface);
  if (!tiles) {
    tiles = new Set();
    tilesBySurface.set(surface, tiles);
  }
  return tiles;
}

/**
 * The tiles among `tiles` that a repaint of `id` reaches: `id`, every one whose visible rect overlaps it, and every
 * one overlapping those. A pane clears its own rect before it paints, erasing what an overlapping pane drew there, so
 * the whole group repaints, in the surface's order, whenever one of them paints on its own.
 */
export function overlapGroup(
  id: string,
  visible: ReadonlyMap<string, Rect>,
  tiles: ReadonlySet<string>,
): string[] {
  const shows = (r: Rect | undefined): r is Rect => r !== undefined && r.width > 0 && r.height > 0;
  if (!shows(visible.get(id))) return [id];
  const group = new Set([id]);
  const queue = [id];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const rect = visible.get(next);
    if (!shows(rect)) continue;
    for (const other of tiles) {
      if (group.has(other)) continue;
      const r = visible.get(other);
      if (shows(r) && rectsOverlap(rect, r)) {
        group.add(other);
        queue.push(other);
      }
    }
  }
  return [...group];
}
