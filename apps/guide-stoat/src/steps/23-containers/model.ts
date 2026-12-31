import type { MinSize } from '@weasel-js/core';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';

/** A box: the paint it is drawn in. Its label is a child node of its own. */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
  /** The minimum size the box was drawn to, which a resize holds it to. */
  minSize?: MinSize;
}

/** A box's label: a part of the box, drawn centered in the pose it is given. */
export interface LabelData {
  role: 'label';
  text: string;
}

/** The backdrop: a plain filled rect, which the default painter draws. */
export interface BackdropData {
  role: 'backdrop';
  fill: Fill;
}

/** A group: the border the default painter draws around its box. A group the kit's Group action makes gets both
 *  fields from `GROUP_FACTORIES`. A group is known by its `kind`, which any group has, so neither is required. */
export interface GroupData {
  role?: 'group';
  border?: Stroke;
}

/** A link from one box to another: a straight line corner to corner across its pose. It names the boxes it joins
 *  but stays where it was drawn when they move. */
export interface LinkData {
  role: 'link';
  from: NodeId;
  to: NodeId;
  /** The line runs from the pose's lower-left corner to its upper-right, rather than upper-left to lower-right. */
  rising: boolean;
}

/** A lane: a strip that lays out the boxes dropped into it. Its painter draws the title, because a child node would
 *  be laid out with the boxes. */
export interface LaneData {
  role: 'lane';
  title: string;
  fill: Fill;
  stroke: Stroke;
}

/** What any node in Stoat holds. `role` says which kind of thing it is. A page and the page run hold `undefined`. */
export type StoatData = BoxData | LabelData | BackdropData | GroupData | LinkData | LaneData | undefined;
