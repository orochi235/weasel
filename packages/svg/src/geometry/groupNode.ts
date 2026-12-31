import type { BooleanShapeOp } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
import type { SvgAnimatedFrom } from '../binder/animationTypes';
import type { NamespaceMeta } from '../meta/namespaceMeta';
import type { Matrix, SvgInherits, SvgNode, SvgPaint, SvgStroke } from '../types';

/**
 * Group node: an SVG `<g>`. Parsing collapses any `transform` attribute onto
 * the descendants' geometry, so a parsed group never has one. On serialize, a
 * non-identity `transform` is emitted as `matrix(a b c d e f)`.
 */
export interface SvgGroupNode {
  kind: 'group';
  children: SvgNode[];
  transform?: Matrix;
  /** Transform already baked into the children and clip, from the space of the saved scene box. */
  boxFrame?: Matrix;
  /** Clips the group's contents. Serializes to a `<clipPath>` def plus
   *  `clip-path="url(#id)"`, and lives in the same space as `children` —
   *  SVG applies the group's own `transform` to the clip as well.
   *  A `<clipPath>` of more than one shape parses back as no clip: SVG
   *  unions them and a `Path` holds one outline. */
  clip?: Path;
  opacity?: number;
  /** The fill its children take when they set none — written as the group's
   *  own `fill`. Absent when it states nothing, which leaves an enclosing group's
   *  to reach its children; `{ kind: 'none' }` keeps that from them. */
  fill?: SvgPaint;
  /** As `fill`, for the stroke: a `paint` of kind `'none'` is a stroke the group turns off. */
  stroke?: SvgStroke;
  inherits?: SvgInherits;
  /** Kept by `ParseOptions.keepHidden` from content SVG does not render:
   *  `display="none"` here, or a leaf under `visibility="hidden"`. Written
   *  back as `display="none"`. */
  hidden?: boolean;
  /** Set on the `<g>` of a boolean group's children, which follows the path
   *  the group draws: the operation that path is of them. Written as
   *  `data-weasel-boolean`; `parseSvg` keeps such a `<g>` hidden even without
   *  `keepHidden`. */
  boolean?: BooleanShapeOp;
  /** Set on the group a text node with a background is written as (`svgLeafFromKit`), which
   *  `svgNodesToKitDrafts` reads back as that one text node. Written as `data-weasel-text-frame`. */
  textFrame?: true;
  /** Set on the group a kit group that paints its box is written as (`svgNodesFromKit`): the box,
   *  then a group of its content. `svgNodesToKitDrafts` reads it back as that one group. Written as
   *  `data-weasel-group-box`. */
  groupBox?: true;
  /** The element's `id`, which an animation or a stylesheet names it by. A copy a `<use>` draws
   *  has none, as it is not the element. */
  id?: string;
  /** Set on a node in a copy `svgNodesFromKit` writes (a container's `copiesFromPose`): the `id` of the node it
   *  repeats. The copy has an `id` of its own, and an animation or a `decorate` naming the source applies to it too. */
  copyOf?: string;
  /** Set on the group a parse makes to clip one element's node: the `id` of that element, which the node in it has.
   *  An animation of the element's transform moves this group, its clip with it. */
  standsFor?: string;
  /** Set on the group a parse makes around what an element whose `display` is animated draws, where `display="none"` hides
   *  it or a `<use>` draws a copy of it: the element's `id`. The animation shows and hides this group. */
  shownBy?: string;
  /** The animated elements its paint properties come from, where a clip moves them: its own
   *  element's or a group's it inherits from. */
  animatedFrom?: SvgAnimatedFrom;
  /** Opaque per-element bag for declared namespaces. See `NamespaceMeta`. */
  meta?: NamespaceMeta;
}
