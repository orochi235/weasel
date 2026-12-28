/** The node a path is read into and written from. */
import type { Path } from '@weasel-js/core';
import type { Matrix, NamespaceMeta, SvgAnimatedFrom, SvgInherits, SvgPaint, SvgStroke } from '../types';

/**
 * Leaf node: a path geometry plus fill/stroke. Other shapes (`<rect>`,
 * `<ellipse>`, etc.) are lowered to this on parse. It has a `rotation` or a
 * `frame`, never both.
 */
export type SvgPathNode = {
  kind: 'path';
  path: Path;
  fill: SvgPaint;
  stroke?: SvgStroke;
  inherits?: SvgInherits;
  /** Element-level opacity (`opacity="..."`), 0..1. */
  opacity?: number;
  /** For a shape under a group whose animated `transform` is singular, such as `scale(0)`: its geometry through the
   *  transforms above that group, which the group's samples move, where `path` holds it collapsed. */
  unbaked?: Path;
  /** Kept by `ParseOptions.keepHidden` from content SVG does not render:
   *  `display="none"` here, or a leaf under `visibility="hidden"`. Written
   *  back as `display="none"`. */
  hidden?: boolean;
  /** The element's `id`, which an animation or a stylesheet names it by. A copy a `<use>` draws
   *  has none, as it is not the element. */
  id?: string;
  /** Set on a node in a copy `svgNodesFromKit` writes (a container's `copiesFromPose`): the `id` of the node it
   *  repeats. The copy has an `id` of its own, and an animation or a `decorate` naming the source applies to it too. */
  copyOf?: string;
  /** The animated elements its paint properties come from, where a clip moves them: its own
   *  element's or a group's it inherits from. */
  animatedFrom?: SvgAnimatedFrom;
  /** Opaque per-element bag for declared namespaces. See `NamespaceMeta`. */
  meta?: NamespaceMeta;
} & (
  | {
      /** Element-level rotation in **radians**, pivoting around the AABB
       *  center of the underlying `path` geometry. Emitted as SVG
       *  `transform="rotate(angleDegrees cx cy)"`. A framed path has none: its
       *  `frame` holds any turn. */
      rotation?: number;
      frame?: undefined;
    }
  | {
      /**
       * The transform the path is drawn under, where it skews or scales unevenly and stretches the stroke, a
       * rounded corner, or a radial gradient: SVG draws a path before its transform, so the stroke's width,
       * ends, dashes, trim, and world-sized heads stretch with it, a corner's arc leaves its circle, and a gradient's
       * circle becomes an ellipse. A `{ px }` stroke holding none of those lengths needs none. `path` stays in
       * the document's coordinates, and `fill` and `stroke` are the frame's own carried through it as a
       * group transform's are (`strokeThroughMatrix`: a width or a radius at the frame's mean scale), so a
       * reader that ignores the frame draws what one without it would. `framedContentOf` gives the path, fill
       * and stroke in the frame. Written as the element's `transform`. It holds any turn, so a framed path has no
       * `rotation`.
       */
      frame: Matrix;
      rotation?: undefined;
    }
);
