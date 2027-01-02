/** A node's representations by on-screen size, and the rule that picks one with hysteresis. */
import type { DrawCommand } from '@weasel-js/renderer';
import type { Node } from 'core/scene/types';
import type { NodeInkCtx, NodePaintCtx } from '../shapeTrait/nodeShapeTypes';
import type { Bounds } from 'core/viewport/fitViewToBounds';

import type { NodeLod, RungId } from 'core/scene/nodeState/nodeLod';

export type { NodeLod, RungId };

/** The rungs every node has. `full` is the painter's own paint; `box` fills the node's pose box and
 *  `none` draws nothing, and both draw in place of the node's children, which are not visited. */
export const BUILT_IN_RUNGS = ['full', 'box', 'none'] as const;

/** What every {@link Rung} declares, whichever way it treats the node's children. */
export interface RungFields<TData, TPose> {
  /** The representation name. Its first declaration defines the paint and child policy at every threshold using it. */
  id: RungId;
  /** Shown while the node measures at least this many device pixels, up to the next rung's. */
  fromPx: number;
  /** What it draws. Absent: the painter's own `paint`. */
  paint?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodePaintCtx): DrawCommand[];
  /** A box enclosing every pixel this rung's `paint` can put down, as a painter's `bounds` does for its own `paint`,
   *  in the same frame. The render index holds a node by the union of these over every rung it can show, so a rung
   *  that paints past the full paint (a badge, a summary) is not pruned with it. Absent, or `null`, on a rung with a
   *  `paint`, the node is held unbounded; a rung with no `paint` of its own is bounded by the painter's. */
  bounds?(node: Node<TData, string, TPose>, pose: TPose, ctx?: NodeInkCtx): Bounds | null;
  /** A bounds box at one scale encloses the paint at every larger scale on the same view axes. */
  boundsShrinkWithZoom?: boolean;
}

/** One representation in a {@link Ladder}. A rung that walks children cannot keep a subset of them. */
export type Rung<TData = unknown, TPose = unknown> = RungFields<TData, TPose> & (
  | { children?: 'walk'; keeps?: never }
  | { children: 'skip'; keeps?: RungKeeps<TData, TPose> }
  | { id: 'box'; children?: 'skip' | 'walk'; keeps?: RungKeeps<TData, TPose>; paint?: never; bounds?: never }
);

/** Under `'skip'`: which of the node's children this rung draws all the same, over its `paint`, as a container
 *  drawn as its header keeps its title. Each draws at its own rung and is part of the node: it cannot be picked or
 *  snapped to, and where it is drawn the node answers. Asked every frame, so one with many children names them
 *  without reading them all, or holds its answer while `reads.childrenVersion` stands. Default none. */
export type RungKeeps<TData = unknown, TPose = unknown> = (node: Node<TData, string, TPose>, children: readonly string[], reads: KeepReads<TData, TPose>) => readonly string[];

/** What a rung deciding which children to keep can ask. */
export interface KeepReads<TData = unknown, TPose = unknown> {
  /** A child, or undefined for an id the scene does not hold. */
  get(id: string): Node<TData, string, TPose> | undefined;
  /** What is selected in the view drawing it: empty for a view with no selection, and for a render that is no view. */
  readonly selected: readonly string[];
  /** The node's `Scene.childrenVersion`: while it stands, its children and each child read as they did when it was
   *  last this, so what was made of them holds. Absent where the walk's source keeps none: read them. */
  readonly childrenVersion?: number;
}

/** How far past a threshold the on-screen size must go before the rung changes. */
export interface LodHysteresis {
  /** Moving up to a rung waits for `fromPx × up`. */
  up: number;
  /** Moving down off a rung waits for `fromPx × down`. A margin above `up` is read as `up`. */
  down: number;
}

/** A rung change's default margins: a node grows half again past a boundary to move up a rung, and shrinks to two thirds of it to move down. */
export const DEFAULT_HYSTERESIS: LodHysteresis = { up: 1.5, down: 0.67 };

/** A kind's representations, coarse to fine. */
export interface Ladder<TData = unknown, TPose = unknown> {
  /** Ascending `fromPx`; the first is shown from 0 whatever it says. */
  rungs: readonly Rung<TData, TPose>[];
  /** The world length measured against `fromPx`. Default in 2D: the longest projected edge of the pose box.
   *  `Infinity` keeps the finest rung, as for text sized in screen pixels. */
  sizeOf?(node: Node<TData, string, TPose>, pose: TPose): number;
  /** Default {@link DEFAULT_HYSTERESIS}. */
  hysteresis?: LodHysteresis;
  /** How long a change of rung takes, in milliseconds: the new one fades in over the old, which then fades out from
   *  under it. Default 0, a change within one frame, as it is under `prefers-reduced-motion` whatever this says. A
   *  view's `LodOptions.fadeMs` says otherwise for all it draws. */
  fadeMs?: number;
}

/**
 * The index of the rung a node shows at `sizePx` device pixels, given the rung it showed last
 * (`prev`, or -1 for none). `from` holds each rung's `fromPx`, ascending.
 *
 * From rung *i* it climbs to *j* once the size reaches `from[j] × up`, and drops once the size falls
 * below `from[i] × down`, leaving a dead band around each threshold so a zoom parked on one does not
 * flicker. With no valid previous index it takes the highest rung the size reaches.
 * An empty list returns -1.
 */
export function rungIndexAt(
  from: readonly number[],
  sizePx: number,
  prev: number,
  h: LodHysteresis = DEFAULT_HYSTERESIS,
): number {
  const n = from.length;
  if (n === 0) return -1;
  if (!Number.isInteger(prev) || prev < 0 || prev >= n) {
    let i = 0;
    while (i + 1 < n && sizePx >= from[i + 1]!) i++;
    return i;
  }
  let i = prev;
  while (i + 1 < n && sizePx >= from[i + 1]! * h.up) i++;
  if (i === prev && i > 0) {
    const down = Math.min(h.down, h.up);
    while (i > 0 && sizePx < from[i]! * down) i--;
  }
  return i;
}


/** Validate combinations that an open rung name cannot distinguish in TypeScript. */
export function validateLadder(painter: string, ladder: Ladder): void {
  for (const rung of ladder.rungs) {
    const reserved = rung.id === 'full' || rung.id === 'box' || rung.id === 'none';
    const field = reserved && rung.paint !== undefined ? 'paint'
      : reserved && rung.bounds !== undefined ? 'bounds'
      : rung.keeps !== undefined && (rung.id === 'none' || (rung.id !== 'box' && rung.children !== 'skip')) ? 'keeps'
      : undefined;
    if (field) throw new Error(`Node shape "${painter}" rung "${rung.id}" cannot use "${field}".`);
  }
}
