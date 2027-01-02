/**
 * The label trait: where along its edge a label sits. Data only — placing the
 * label on the route is `label`'s job, so layout can read one without
 * reaching the scene.
 */
import type { Point as Vec2 } from '@weasel-js/geom';

/** Where along an edge a label sits. */
export interface DiagramLabel {
  /** `'start'`, `'mid'` and `'end'` are 0, 0.5 and 1; a number is that
   *  fraction of the route's length. `{ near }` is the point on the route
   *  nearest `near`, in world coordinates — where `layered` leaves a label
   *  room — so a bend added or removed elsewhere leaves the label on the
   *  stretch it was on. `laidOut` marks a point a layout chose rather than an
   *  author: whoever moves the label gives a new `at` without it. A point
   *  with no mark, as in a file saved before there was one, counts as the
   *  author's. */
  at: 'start' | 'mid' | 'end' | number | { near: Vec2; laidOut?: true };
  /** Retains a label's destination run after a drag changes its station to a fraction. */
  run?: 'last';
  /** The data edge omitted its placement, so Reset label restores inheritance. */
  inherited?: true;
  /** World units between the route and the label's near side, to the **left
   *  of the direction of travel** — above a left-to-right edge. Default 0,
   *  which centers the label on the line. */
  offset?: number;
  /** For `'start'` and `'end'` only: world units between the route's end and
   *  the label's near side, along the route, so a label at an end clears the
   *  shape the route leaves or meets. Default 0, which centers it on the end. */
  inset?: number;
  /** Where label placement moved it, off a station something covered:
   *  `at` a fraction of the route's length, `offset` as above. Read in place
   *  of `at` and `offset`, which stay the author's preference. Written only
   *  by placement (`installLabelPlacement`). */
  placed?: LabelSpot;
  /** `false` keeps placement from ever moving this label. */
  dodge?: false;
  /** Where the label stood before a drag first moved it, as its author
   *  placed it ({@link authoredLabel}): what Reset label puts back. Written
   *  by a drag, and kept by every drag after it; never nested. Absent, no
   *  drag moved the label, as in a file saved before there was this field,
   *  and its placement is the author's. A `near` point here is in world
   *  coordinates, as `at`'s is. */
  draggedFrom?: DiagramLabel;
}

/** A station placement chose: a fraction of the route's length, and the
 *  offset from the line. */
export interface LabelSpot {
  at: number;
  offset: number;
}

/** Where a drag leaves a label: its spot, and the run of the route `at` is measured along. */
export type LabelDragSpot = LabelSpot & Pick<DiagramLabel, 'run'>;

/** Where an edge label sits when neither the edge nor the scene says. */
export const LABEL_PLACEMENT: DiagramLabel = { at: 'mid', offset: 9 };

/** `label` as its author placed it: at the middle where a layout chose the point, and without the spot placement moved
 *  it to. */
export function authoredLabel(label: DiagramLabel): DiagramLabel {
  const { placed: _p, ...own } = label;
  return typeof own.at === 'object' && own.at.laidOut === true ? { ...own, at: 'mid' } : own;
}

/** `previous` dragged to `spot`: pinned there, and remembering where it stood before its first drag. */
export function draggedLabel(previous: DiagramLabel, spot: LabelDragSpot): DiagramLabel {
  return { ...spot, dodge: false, draggedFrom: previous.draggedFrom ?? authoredLabel(previous) };
}

/** The label trait on a node's data, or `null`. */
export function diagramLabelOf(node: { data: unknown }): DiagramLabel | null {
  const data = node.data;
  if (data === null || typeof data !== 'object') return null;
  const trait = (data as { diagram?: unknown }).diagram;
  if (trait === null || typeof trait !== 'object') return null;
  const label = (trait as { label?: unknown }).label;
  if (label === null || typeof label !== 'object') return null;
  return 'at' in label ? (label as DiagramLabel) : null;
}
