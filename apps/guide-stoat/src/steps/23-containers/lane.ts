import {
  asNodeId, useDepSource, type CanDropIntoDep, type LayoutStrategy, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { rowSlots, slots } from '@weasel-js/guides';

// --8<-- [start:lane-layout-key]
/** The key the lane's layout is registered under: what a saved file holds in place of the function. */
export const LANE_LAYOUT_KEY = 'stoat:lane';
/** How many boxes a lane holds. */
export const LANE_SLOTS = 4;
const roleOf = (node: { data: unknown } | undefined) => (node?.data as { role?: string } | undefined)?.role;
const row = rowSlots();
const SLOTS = slots<RectPose>({
  arrangement: (bounds, count) => row(bounds, count).slice(0, LANE_SLOTS),
});
/** A lane's layout: its children in one row of slots, spaced evenly across the lane, up to `LANE_SLOTS`. Past that
 *  the row is short of slots, so the scene takes back whatever edit put one more box in, a duplicate as much as a
 *  drop. A child that is not a box takes no slot however it arrives, a group made in the lane as much as a drop, so
 *  the scene takes that edit back whole too. */
export const LANE_LAYOUT: LayoutStrategy<RectPose> = {
  ...SLOTS,
  arrive: (container, children, arrivals) => (
    children.some((child) => arrivals.has(child.id) && roleOf(child.node) !== 'box')
      ? null
      : SLOTS.arrive?.(container, children, arrivals)
  ),
};
// --8<-- [end:lane-layout-key]
/** What a full lane tells a drag held over it, and the button that adds to it. */
export const LANE_FULL = 'The lane is full';

// --8<-- [start:lane-drops]
/** Which parents take a drop, as a component of Stoat's preset: the canvas renders it, and a move asks the dep it
 *  publishes before it puts anything in a container. Without the dep, a group takes any drop and a mark takes none,
 *  and a lane is a mark. */
export function LaneDrops({ scene }: PresetComponentProps) {
  useDepSource('canDropInto', (): CanDropIntoDep => (parent, ids) => {
    const node = scene.get(asNodeId(parent));
    // A group takes any drop, as it does with no dep. A page is a group.
    if (node?.kind === 'group') return true;
    // A lane takes boxes and nothing else. `false` is a silent no: the drag goes on as though no lane were there.
    if (roleOf(node) !== 'lane' || !ids.every((id) => roleOf(scene.get(asNodeId(id))) === 'box')) return false;
    // A box already in the lane is only changing slots. A no with a reason is shown beside the pointer.
    const staying = scene.childrenOf(asNodeId(parent)).filter((id) => !ids.includes(id)).length;
    return staying + ids.length <= LANE_SLOTS || { refuse: LANE_FULL };
  });
  return null;
}
// --8<-- [end:lane-drops]
