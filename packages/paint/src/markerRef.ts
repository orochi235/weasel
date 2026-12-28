/** How a stroke names a marker, or carries one. */
import type { Paint, ScreenLength } from './paint';

/**
 * The kit's built-in marker vocabulary, open on the string the way
 * `PaintKind` is so a consumer's registered key typechecks.
 */
export type KitMarkerKey =
  | 'arrow' | 'arrow-open' | 'arrow-concave' | 'triangle-hollow'
  | 'diamond' | 'diamond-hollow'
  | 'circle' | 'square' | 'bar' | 'dot'
  | 'crow-one' | 'crow-many' | 'crow-zero-one' | 'crow-one-many' | 'crow-zero-many';
/** A marker shape's key: a built-in {@link KitMarkerKey} or a consumer-registered name. */
export type MarkerKey = KitMarkerKey | (string & {});

/**
 * A marker on one end (or every interior vertex) of a stroke.
 *
 * `size` is the length of one marker unit, and replaces the stroke width
 * rather than multiplying it: a bare number is world units, however wide the
 * line. Omitted, one unit is the resolved stroke width — SVG's
 * `markerUnits="strokeWidth"`; given, it is `userSpaceOnUse`. A `{ px }` size
 * holds its screen size through a zoom, as a `{ px }` stroke width does.
 *
 * `opacity`, 1 where it is left out, multiplies the opacity of each paint the marker has of its own. What it draws in
 * the line's paint takes the line's alone.
 *
 * `drawing` is the marker itself, carried by the reference: it is drawn
 * whatever the marker registry holds under `key`, which then only names it.
 */
export type MarkerRef = MarkerKey | { key: MarkerKey; size?: ScreenLength; opacity?: number; drawing?: MarkerDrawing };

/** What a marker's fill or outline is painted in. `'line'` means the stroke's own paint — SVG 2's
 *  `context-stroke`, as the default rather than an opt-in. */
export type MarkerPaint = Paint | 'line' | 'none';

/**
 * A marker as data, for one that belongs to a document rather than to the
 * program: an imported SVG's own `<marker>`, say. It is saved, copied, undone
 * and sent to a worker with the stroke holding it, and is gone when that is.
 * Lengths are in marker units, and it points along +x from its anchor at the
 * origin. Replace one rather than writing into it: what it draws is read once.
 */
export interface MarkerDrawing {
  /** The geometry, as SVG path data, and filled as SVG fills it: an open subpath is closed for the fill,
   *  whatever the kit's default open fill is. */
  d: string;
  /** Default `'nonzero'`. */
  fillRule?: 'nonzero' | 'evenodd';
  /** Default `'line'`. */
  fill?: MarkerPaint;
  /** Omitted, no outline. Its paint defaults to `'line'`. */
  outline?: { width: number; paint?: MarkerPaint };
  /** How far back along the line the stroke stops. Default 0. */
  inset?: number;
  /** `'auto'` (default) follows the line; a number is a fixed angle in radians. */
  orient?: 'auto' | number;
}
