/**
 * How far a stroke's marker heads reach from the path they sit on: what culling, paint bounds and a path
 * node's grab reach pad the path's own bounds by.
 */

import { resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath, type Rect } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import { markerOf, type MarkerEntry } from './strokeMarkers';
import { quantizeStrokeScale } from './quantizeStrokeScale';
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

/** How far `b`'s farthest corner lies from its anchor once the box is moved `dx` along x. */
function cornerReach(b: Rect, dx: number): number {
  // A head turns to its segment's direction, so it reaches as far as its box's farthest corner, whichever way.
  const x = Math.max(Math.abs(b.x + dx), Math.abs(b.x + b.width + dx));
  const y = Math.max(Math.abs(b.y), Math.abs(b.y + b.height));
  return Math.hypot(x, y);
}

/**
 * How far `entry` built at `size` reaches from the line, outline included. A start or end head with an inset
 * (`seats`) is seated `inset` past the line's cut, which is on the line, and may lie well off the path's own end
 * on a bent line, so it is measured from the cut: its box moved along its axis by the inset, whichever way that
 * axis points. It may also sit on the line's
 * end, where its insets eat the line, so it reaches at least as far as from its anchor.
 */
function headReach(entry: MarkerEntry, size: number, resolved: Stroke, source: Stroke, seats: boolean): number {
  const b = headBox(entry, size, resolved, source);
  const radius = cornerReach(b, 0);
  const inset = seats ? (entry.inset ?? 0) * size : 0;
  // A fixed angle turns the head about its back, on the cut, as the line's own direction does: the same reach.
  const seated = inset > 0 ? cornerReach(b, inset) : radius;
  return Math.max(radius, seated) + (entry.outline ? (entry.outline.width / 2) * size : 0);
}

/**
 * How far `stroke`'s markers can paint from the path: a mid head from the
 * vertex it sits on, a seated start or end head from the line's cut, split by
 * where each is built: `world` in world units for a head with a world size,
 * `px` in screen pixels for one with a `{ px }` size. A head with no size
 * takes the stroke width, and with it the width's units. Each head is measured
 * at the size it is drawn, since its geometry need not grow with it: a `{ px }`
 * one as a view at `scale` screen pixels per world unit builds it, in world, and
 * at its pixel size on screen. The canvas resolves a `{ px }` length at a snapped
 * scale (`quantizeStrokeScale`) and an export at the exact one, so both count.
 * Culling and a path node's grab reach both measure through here.
 */
export function markerReach(stroke: Stroke, signedScale = 1): { world: number; px: number } {
  // A mirrored view (negative scale) is as many pixels per unit as its magnitude.
  const scale = Math.abs(signedScale);
  const reach = { world: 0, px: 0 };
  growReach(reach, stroke, scale, () => scale);
  if (hasPxLength(stroke)) growReach(reach, stroke, scale, (px) => quantizeStrokeScale(px, scale));
  return reach;
}

/** Whether a head's size or the width it is handed is a `{ px }` length, which the canvas snaps. */
function hasPxLength(stroke: Stroke): boolean {
  return typeof stroke.width === 'object'
    || [stroke.markerStart, stroke.markerMid, stroke.markerEnd].some((ref) => typeof ref === 'object' && typeof ref.size === 'object');
}

/** Grow `reach` by `stroke`'s heads with each `{ px }` length resolved at the scale `at` gives it. */
function growReach(reach: { world: number; px: number }, stroke: Stroke, scale: number, at: (px: number) => number): void {
  const width = stroke.width ?? 1;
  const resolved = withResolvedWidth(stroke, typeof width === 'object' ? resolveScreenLength(width, at(width.px)) : width);
  const scaled = Number.isFinite(scale) && scale > 0;
  for (const [ref, seats] of [[stroke.markerStart, true], [stroke.markerMid, false], [stroke.markerEnd, true]] as const) {
    if (ref === undefined) continue;
    const entry = markerOf(ref);
    if (entry === undefined) continue;
    const size = typeof ref === 'string' || ref.size === undefined ? width : ref.size;
    if (typeof size === 'number') {
      reach.world = Math.max(reach.world, headReach(entry, size, resolved, stroke, seats));
      continue;
    }
    const onScreen = headReach(entry, size.px, resolved, stroke, seats);
    const inWorld = scaled ? headReach(entry, size.px / at(size.px), resolved, stroke, seats) * scale : 0;
    reach.px = Math.max(reach.px, onScreen, inWorld);
  }
}
