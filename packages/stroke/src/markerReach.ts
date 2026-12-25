/**
 * How far a stroke's marker heads reach from the path they sit on: what culling, paint bounds and a path
 * node's grab reach pad the path's own bounds by.
 */

import { resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath, type Rect } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import { markerOf, type MarkerEntry } from './strokeMarkers';
import { markerReadsKey, markerShape, withResolvedWidth } from './markerHeads';

/** Distinct sizes and readings kept per entry before its map is dropped. */
const READINGS_PER_ENTRY = 64;

/** Each entry's box at its anchor, per size and value of the fields it reads, or per size and stroke object when
 *  it does not say which. */
const boxByReading = createPart<MarkerEntry, Map<string, Rect>>(() => new Map());
const boxByStroke = createPart<MarkerEntry, WeakMap<Stroke, Map<string, Rect>>>(() => new WeakMap());

function remembered(map: Map<string, Rect>, key: string, measure: () => Rect): Rect {
  let box = map.get(key);
  if (box === undefined) {
    if (map.size >= READINGS_PER_ENTRY) map.clear();
    map.set(key, (box = measure()));
  }
  return box;
}

/** `entry`'s box at `size` under `resolved`, the stroke its geometry is handed; `source` is the caller's stroke,
 *  which a cache keyed on the stroke object follows. */
function headBox(entry: MarkerEntry, size: number, resolved: Stroke, source: Stroke): Rect {
  const measure = () => boundsOfPath(markerShape(entry, size, resolved));
  const reads = markerReadsKey(entry, resolved);
  if (reads !== null) return remembered(boxByReading(entry), `${size}|${reads}`, measure);
  const byStroke = boxByStroke(entry);
  let map = byStroke.get(source);
  if (map === undefined) byStroke.set(source, (map = new Map()));
  return remembered(map, `${size}|${resolved.width}`, measure);
}

/** How far `entry` built at `size` reaches from its anchor, outline included. */
function headReach(entry: MarkerEntry, size: number, resolved: Stroke, source: Stroke): number {
  const b = headBox(entry, size, resolved, source);
  // A head turns to its segment's direction, so it reaches as far as its box's farthest corner, whichever way.
  const x = Math.max(Math.abs(b.x), Math.abs(b.x + b.width));
  const y = Math.max(Math.abs(b.y), Math.abs(b.y + b.height));
  return Math.hypot(x, y) + (entry.outline ? (entry.outline.width / 2) * size : 0);
}

/**
 * How far `stroke`'s markers can paint from the vertex each sits on, split by
 * where each is built: `world` in world units for a head with a world size,
 * `px` in screen pixels for one with a `{ px }` size. A head with no size
 * takes the stroke width, and with it the width's units. Each head is measured
 * at the size it is drawn, since its geometry need not grow with it: a `{ px }`
 * one both as a uniform view at `scale` screen pixels per world unit builds it,
 * in world, and as a stretching view builds it, on screen at its pixel size.
 * Culling and a path node's grab reach both measure through here.
 */
export function markerReach(stroke: Stroke, scale = 1): { world: number; px: number } {
  const reach = { world: 0, px: 0 };
  const width = stroke.width ?? 1;
  const resolved = withResolvedWidth(stroke, resolveScreenLength(width, scale));
  const scaled = Number.isFinite(scale) && scale > 0;
  for (const ref of [stroke.markerStart, stroke.markerMid, stroke.markerEnd]) {
    if (ref === undefined) continue;
    const entry = markerOf(ref);
    if (entry === undefined) continue;
    const size = typeof ref === 'string' || ref.size === undefined ? width : ref.size;
    if (typeof size === 'number') {
      reach.world = Math.max(reach.world, headReach(entry, size, resolved, stroke));
      continue;
    }
    const onScreen = headReach(entry, size.px, resolved, stroke);
    const inWorld = scaled ? headReach(entry, size.px / scale, resolved, stroke) * scale : 0;
    reach.px = Math.max(reach.px, onScreen, inWorld);
  }
  return reach;
}
