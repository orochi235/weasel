import type { Fill, Stroke } from '@weasel-js/paint';

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';

/** A box: the paint it is drawn in. Its label is a child node of its own. */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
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

/** What any node in Stoat holds. `role` says which kind of thing it is. */
export type StoatData = BoxData | LabelData | BackdropData | GroupData;
