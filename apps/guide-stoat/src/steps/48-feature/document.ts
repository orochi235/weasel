import { asNodeId, type AddNodeSpec, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { createBlankScene } from '../47-diagram/document';
import type { BoxData, StoatData, StoatLayer } from '../47-diagram/model';

/** The example's boxes, by the names it gives them. */
export const ID = { start: asNodeId('start'), work: asNodeId('work'), done: asNodeId('done') };

/** A box at the top of the tree, its pose in world units, filled in one color and outlined in another. */
function box(id: NodeId, pose: RectPose, fill: string, stroke: string): AddNodeSpec<StoatData, StoatLayer> {
  const data: BoxData = { role: 'box', fill: { paint: { color: fill } }, stroke: { paint: { color: stroke }, width: 2 } };
  return { id, kind: 'mark', layer: 'boxes', pose, data };
}

/** Two boxes side by side, and a smaller one below them, last so that it is drawn over the others. */
const BOXES = [
  box(ID.start, { x: 40, y: 40, width: 120, height: 80 }, '#9ecae1', '#3182bd'),
  box(ID.work, { x: 240, y: 40, width: 120, height: 80 }, '#a1d99b', '#31a354'),
  box(ID.done, { x: 140, y: 180, width: 80, height: 60 }, '#fdd0a2', '#e6550d'),
];

/** The example's document: a blank Stoat document, with its layers, history, and registry, holding three boxes. */
export function createFeatureScene(): Scene<StoatData, StoatLayer> {
  return createBlankScene(BOXES);
}
