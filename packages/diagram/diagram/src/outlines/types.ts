import type { Path } from '@weasel-js/core/math';
import type { Rect } from '@weasel-js/geom';

/** An axis-aligned box. This is `PoseDescriptor.getBounds`'s return shape
 *  minus its optional `rotation`, deliberately: an outline is built in the
 *  shape's own unrotated frame, and the caller reads rotation separately
 *  through `getRotation` and applies it to the finished path. */
export type Bounds = Rect;

/** What an outline is told of the node it draws, besides its bounds. */
export interface OutlineContext {
  /** Whether the node holds rows, so an outline that is all figure can leave them room: a tall state bar stops short of
   *  a strip for its label, and runs its whole length without one. Default false. */
  labeled?: boolean;
}

/** A named outline: how its shape is built in a node's bounds, and where the
 *  node's rows may sit inside it. Every method is handed the same context for
 *  one node, so what is painted, picked, and laid out agree. */
export interface OutlineDef {
  /** Filled and stroked; also the node's silhouette for picking and clipping. */
  path(bounds: Bounds, ctx?: OutlineContext): Path;
  /** Stroked only, over the fill: a cylinder's front rim, a note's fold. */
  detail?(bounds: Bounds, ctx?: OutlineContext): Path;
  /** Filled in the stroke's color, over the fill: a start state's dot, a fork's bar. */
  solid?(bounds: Bounds, ctx?: OutlineContext): Path;
  /** The largest box rows can occupy without leaving the shape. Default the bounds. */
  content?(bounds: Bounds, ctx?: OutlineContext): Bounds;
  /** The inverse of `content`: a box whose content is at least `content`. Default the content size. */
  boxForContent?(content: Pick<Bounds, 'width' | 'height'>, ctx?: OutlineContext): Pick<Bounds, 'width' | 'height'>;
}
