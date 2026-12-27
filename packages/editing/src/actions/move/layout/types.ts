import type { NodeId, StrategyView } from '@weasel-js/core';
import type { MoveRefusal } from '../refusal';
import type { LayoutStrategy, LayoutContainer, LayoutChild, LayoutDrop, DropTarget as LayoutDropTarget } from '@weasel-js/core/engine';

/** Resolved layout drop for the latest onMove frame. Only set when a layout
 *  container accepted the whole selection. Holding what the strategy saw is
 *  what lets the commit write the drop the preview showed. */
export interface LayoutPass {
  layout: LayoutStrategy<unknown>;
  container: LayoutContainer;
  /** The container as the strategy sees it; its `toWorld` takes what `commitDrop` returns to world. */
  view: StrategyView<unknown>;
  /** Every dragged child, in selection order, in the strategy's space. */
  drop: LayoutDrop<unknown>;
  /** The container's children that stay, in the strategy's space. */
  children: LayoutChild<unknown>[];
  target: LayoutDropTarget<unknown>;
}

/** One frame's layout result. `dropCenter` is set whenever anything was
 *  dragged, whether or not a container took the drop. */
export interface DropPass {
  dropCenter: { x: number; y: number };
  /** Null when no container accepted every member of the selection. */
  pass: LayoutPass | null;
  /** The poses this frame of what the drop moves besides the drag, in each one's stored frame: siblings making room,
   *  and those a container left behind closes up. Surfaced as `previewOpaqueIds` so they paint settled rather than
   *  as ghosts under the pointer. */
  reflow: ReadonlyMap<NodeId, unknown>;
  /** The container under the drop that refuses it with a reason. */
  refused?: MoveRefusal;
}
