/**
 * Where one node is placed when its geometry and its transform both animate. The transform targets own the
 * node's pose: its box at rest and the change its transforms make to it. The geometry targets own the box's
 * size and place at rest, as the shape's attributes give it. Each reaches the other's part through here, so the
 * box a geometry value gives moves with the transform's change, shown or committed, and a transform shows the box
 * the geometry gives.
 */
import type { Rect } from '@weasel-js/geom';
import type { SvgDraftPose } from '../unpack/draftPose';

/** What a node's transform targets answer about it. */
export interface Mover {
  /** The pose the node shows at with its box at rest `box`, under the change its transforms show now, or have
   *  committed where none shows. */
  shownAt(box: Rect): SvgDraftPose;
  /** Takes `box` as the node's box at rest, and has `write` commit the pose it then stands at, under the change
   *  committed. */
  commitBox(box: Rect, write: (pose: SvgDraftPose) => void): void;
  /** Shows the node again, its geometry's box having changed. */
  reshow(): void;
}

/** The two sides' hooks, by node id. */
export interface Placements {
  readonly movers: Map<string, Mover>;
  /** The box at rest each node's geometry shows, where it shows one. */
  readonly boxes: Map<string, Rect>;
  /** How each node's geometry draws itself again where its transform's change has moved. */
  readonly replacers: Map<string, () => void>;
}

export const createPlacements = (): Placements => ({ movers: new Map(), boxes: new Map(), replacers: new Map() });
