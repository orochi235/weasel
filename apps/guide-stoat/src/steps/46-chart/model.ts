import type { MinSize } from '@weasel-js/core';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { ImageNodeData } from '@weasel-js/renderer';
import type { TextNodeData } from '@weasel-js/text-tools';
import type { ChartData } from './chart';
import type { LabelData } from '../26-text/label';

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';

/** A box: the paint it is drawn in, and the minimum size it was drawn to, which a resize holds it to. Its label is a
 *  child node of its own, a text node (`label.ts`). */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
  minSize?: MinSize;
}

/** The backdrop: a plain filled rect, which the default painter draws. */
export interface BackdropData {
  role: 'backdrop';
  fill: Fill;
}

/** A group: the border the default painter draws around its box, and the panel it fills its box with under its
 *  children, which is also what it is drawn as while it is collapsed. A group the kit's Group action makes gets its
 *  role and border from `GROUP_FACTORIES`. A group is known by its `kind`, which any group has, so no field is
 *  required. */
export interface GroupData {
  role?: 'group';
  border?: Stroke;
  background?: Fill;
}

/** A link from one box to another. Its `dependsOn` names the two boxes and its path derives from them, so the data
 *  holds only the stroke the kit's painter for derived paths draws that path in. */
export interface LinkData {
  role: 'link';
  stroke: Stroke;
}

/** A lane: a strip that lays out the boxes dropped into it. Its painter draws the title, because a child node would
 *  be laid out with the boxes. */
export interface LaneData {
  role: 'lane';
  title: string;
  fill: Fill;
  stroke: Stroke;
}

/** A picture: a dropped or pasted image, made by the kit's image handler. Its data is the kit's, with no role of
 *  Stoat's: core's built-in painter draws any node whose data holds `image.src`, which here is the file's bytes as a
 *  `data:` URI. */
export interface PictureData extends ImageNodeData {
  role?: undefined;
}

/** A text: a pasted or dropped plain string, made by the kit's text preset as its own text node. Its data is the
 *  kit's, with no role of Stoat's, as a picture's is. */
export interface PlainTextData extends TextNodeData {
  role?: undefined;
}

/** What any node in Stoat holds. `role` says which kind of thing it is. A page and the page run hold `undefined`, and
 *  a chart's nodes hold the plot package's data, with no role (`chart.ts`). */
export type StoatData =
  | BoxData | LabelData | PlainTextData | BackdropData | GroupData | LinkData | LaneData | PictureData | ChartData | undefined;
