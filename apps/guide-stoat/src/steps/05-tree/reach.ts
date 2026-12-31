import { pagesBounds, sceneWorldUnder, unionAabb, type PlacedPage, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { PAN_LIMIT } from '../03-view/page';

/** A world rectangle: what the view may pan across. */
export interface Reach { x: number; y: number; width: number; height: number }

/** How far one press of "Move group" moves the group down, in world units. */
export const MOVE_STEP = 40;
/** How far past the pages the view may pan, in steps whose pan limit follows the pages. */
export const PAN_MARGIN = 200;

/** The pan limit around `pages`: their box with `PAN_MARGIN` on every side, or around `empty` when there are none. */
export function reachOfPages(pages: readonly PlacedPage[], empty: Reach): Reach {
  const run = pagesBounds(pages) ?? empty;
  const grow = 2 * PAN_MARGIN;
  return { x: run.x - PAN_MARGIN, y: run.y - PAN_MARGIN, width: run.width + grow, height: run.height + grow };
}

// --8<-- [start:stays-in-reach]
/** Whether node `id`, given `pose` under its parent, would lie wholly inside `reach`: its world box, turned corners
 *  included. The view can show all of `reach` at some pan and zoom, so a node inside it can always be found again. */
export function staysInReach<D, L extends string>(
  scene: Scene<D, L>, id: NodeId, pose: RectPose, reach: Reach = PAN_LIMIT,
): boolean {
  const parent = scene.get(id)?.parent ?? null;
  const posed = scene as unknown as Parameters<typeof sceneWorldUnder>[0];
  const box = unionAabb([sceneWorldUnder(posed, parent, pose) as RectPose]);
  return box !== null && box.x >= reach.x && box.y >= reach.y
    && box.x + box.width <= reach.x + reach.width && box.y + box.height <= reach.y + reach.height;
}

/** Whether "Move group" may move `id` down another step: it is there, and the move keeps it in `reach`. Locks are
 *  the caller's to check, as they are for "Turn group". */
export function canMoveDown<D, L extends string>(scene: Scene<D, L>, id: NodeId, reach: Reach = PAN_LIMIT): boolean {
  const node = scene.get(id);
  return node !== undefined && staysInReach(scene, id, { ...node.pose, y: node.pose.y + MOVE_STEP }, reach);
}
// --8<-- [end:stays-in-reach]
