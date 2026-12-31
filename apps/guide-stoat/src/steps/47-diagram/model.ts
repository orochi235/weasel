import type { MinSize } from '@weasel-js/core';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { ImageNodeData } from '@weasel-js/renderer';
import type { DiagramEdge, DiagramLabel, DiagramNode } from '@weasel-js/diagram';
import type { TextNodeData } from '@weasel-js/text-tools';
import type { ChartData } from './chart';
import type { LabelData } from '../26-text/label';

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';

// --8<-- [start:box-data]
/** A box: the paint it is drawn in. Its label is a child node of its own, a text node (`label.ts`). `diagram` makes
 *  it a participant of the diagram package: a node connectors run between and layout places. The large document's
 *  boxes have none. */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
  minSize?: MinSize;
  diagram?: DiagramNode;
  // --8<-- [end:box-data]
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

// --8<-- [start:edge-data]
/** A connector, as the diagram package makes one: its `dependsOn` names the two boxes, `diagram` says which port of
 *  each it runs from and how it is routed, and the kit's painter for derived paths draws the route in `stroke`. */
export interface EdgeData {
  role?: undefined;
  diagram: DiagramEdge;
  stroke: Stroke;
}

// --8<-- [end:edge-data]
// --8<-- [start:edge-label-data]
/** A connector's label: a text node of the kit's, carrying the diagram package's label trait, which places it on the
 *  connector's route. */
export interface EdgeLabelData extends TextNodeData {
  role?: undefined;
  diagram: DiagramLabel;
}

// --8<-- [end:edge-label-data]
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

/** What any node in Stoat holds. `role` says which kind of thing it is. A page and the page run hold `undefined`, a
 *  chart's nodes hold the plot package's data, and a connector and its label the diagram package's, with no role. */
export type StoatData =
  | BoxData | LabelData | PlainTextData | BackdropData | GroupData | EdgeData | EdgeLabelData | LaneData | PictureData
  | ChartData | undefined;
