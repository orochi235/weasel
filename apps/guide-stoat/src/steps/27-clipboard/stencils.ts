import {
  commitSelectionFrom, type InsertDep, type InsertEnds, type InsertExtras, type OperandsDep, type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

/** The type a stencil travels as: the type a carry from the palette declares, and the MIME type Stoat's content
 *  handler claims. A name of Stoat's own, so nothing else on the page answers to it. */
export const STENCIL_TYPE = 'application/x-stoat-stencil';

/** A box style on the palette: the text a new box's label starts with, and the colors the box is painted in. */
export interface Stencil {
  id: string;
  label: string;
  fill: string;
  stroke: string;
}

/** The palette's stencils, in order. */
export const STENCILS: readonly Stencil[] = [
  { id: 'note', label: 'Note', fill: '#fff7bc', stroke: '#d95f0e' },
  { id: 'step', label: 'Step', fill: '#deebf7', stroke: '#3182bd' },
  { id: 'risk', label: 'Risk', fill: '#fee0d2', stroke: '#de2d26' },
];

/** The size a stencil's box lands at, in world units: the size the document's own boxes open at. */
export const STENCIL_SIZE = { width: 120, height: 80 };

/** The stencil a payload names. Only the id travels, so a payload from anywhere else names none. */
export function stencilNamed(value: unknown): Stencil | undefined {
  return STENCILS.find((stencil) => stencil.id === value);
}

/** The box a stencil lands in when its middle is at `center`, in world coordinates. */
export function stencilBoundsAt(center: { x: number; y: number }): RectPose {
  return { x: center.x - STENCIL_SIZE.width / 2, y: center.y - STENCIL_SIZE.height / 2, ...STENCIL_SIZE };
}

/** Makes a stencil's box in `bounds` through a canvas's `insert` dep, the one way Stoat makes a box: it comes with
 *  its label, lands in the group the canvas has entered or else on the page under its middle, and is one undo entry that leaves it selected. The stencil's colors
 *  travel as the insert's style, which Stoat's dep reads ahead of the preferences. */
export function insertStencil(
  insert: InsertDep,
  operands: Pick<OperandsDep, 'get'> | undefined,
  stencil: Stencil,
  bounds: RectPose,
): NodeId | null {
  const { extras, ends } = stencilInsert(stencil, bounds);
  return insert.commit(bounds, extras, ends, commitSelectionFrom(operands));
}

/** What an insert of a stencil's box in `bounds` is asked with: the box kind, the stencil's label, and its colors as
 *  the insert's style, and the ends of the drag that would have drawn the box. A drop's preview asks `peek` with these
 *  on each frame, and its release `commit`, so the two answer for the same box. */
export function stencilInsert(stencil: Stencil, bounds: RectPose): { extras: InsertExtras; ends: InsertEnds } {
  const extras: InsertExtras = {
    kind: 'box',
    label: stencil.label,
    style: { fill: { color: stencil.fill }, stroke: { color: stencil.stroke } },
  };
  const corner = { x: bounds.x, y: bounds.y };
  const opposite = { x: bounds.x + bounds.width, y: bounds.y + bounds.height };
  // The ends of the drag that would have drawn this box, and the point that picks its page when no group is entered:
  // its middle.
  const site = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  return { extras, ends: { start: corner, end: opposite, site } };
}
