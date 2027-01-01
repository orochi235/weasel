import {
  asNodeId, type CanDropIntoDep, type LayoutStrategy, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import { rowSlots, slots, type Slot } from '@weasel-js/guides';
import { LANE_TITLE_HEIGHT } from './drawBox';

const roleOf = (node: { data: unknown } | undefined) => (node?.data as { role?: string } | undefined)?.role;
/** Whether a node is one of Stoat's boxes, which is all a lane takes. */
const isBox = (node: { data: unknown } | undefined) => roleOf(node) === 'box';

/** The key the lane's layout is registered under: what a saved file holds in place of the function. */
export const LANE_LAYOUT_KEY = 'stoat:lane';
/** How many boxes a lane holds. */
export const LANE_SLOTS = 4;
/** A slot in the lane's row, carrying the lane's top edge, which its title hangs from. */
type LaneSlot = Slot & { top: number };
const row = rowSlots();
const laneSlots = slots<RectPose>({
  arrangement: (bounds, count): LaneSlot[] => row(bounds, count).map((slot) => ({ ...slot, top: bounds.y })),
  // Past `LANE_SLOTS` the lane refuses, so the scene takes back whatever edit put one more box in, a duplicate as much
  // as a drop.
  capacity: LANE_SLOTS,
  // Centered on its slot, but never over the title. A box taller than the room under it runs past the lane's bottom.
  slotToPose: (slot, pose) => ({
    ...pose,
    x: slot.x - pose.width / 2,
    y: Math.max(slot.y - pose.height / 2, (slot as LaneSlot).top + LANE_TITLE_HEIGHT),
  }),
});
/** A lane's layout: its boxes in one row of slots under its title, spaced evenly across the lane, up to `LANE_SLOTS`.
 *  It takes boxes and nothing else, whatever edit brings them: a group made inside it is refused, and the scene takes
 *  the Group back. */
export const LANE_LAYOUT: LayoutStrategy<RectPose> = {
  ...laneSlots,
  arrive: (container, children, arrivals) =>
    children.some((c) => arrivals.has(c.id) && !isBox(c.node)) ? null : laneSlots.arrive!(container, children, arrivals),
};
/** What a full lane tells a drag held over it, and the button that adds to it. */
export const LANE_FULL = 'The lane is full';

/** Which parents take a drop, as the `canDropInto` dep answers it for `scene`. A group takes any drop, and a lane
 *  takes boxes up to `LANE_SLOTS`; nothing else takes any. */
export const laneCanDropInto = (
  scene: Pick<PresetComponentProps['scene'], 'get' | 'childrenOf'>,
): CanDropIntoDep => (parent, ids, leaving = [], arriving = []) => {
  const node = scene.get(asNodeId(parent));
  // A group takes any drop, as it does with no dep. A page is a group.
  if (node?.kind === 'group') return true;
  // A lane takes boxes and nothing else. `false` is a silent no: the drag goes on as though no lane were there.
  if (roleOf(node) !== 'lane' || !ids.every((id) => isBox(scene.get(asNodeId(id))))) return false;
  // What a duplicate, a clone, a paste, or an insert brings is not in the scene yet, and an insert's data is not known.
  if (!arriving.every(({ data }) => data === undefined || isBox({ data }))) return false;
  // A box already in the lane is only changing slots, and one leaving it in the same edit, as a swap trades it away,
  // frees its slot. A no with a reason is shown to the user.
  const staying = scene.childrenOf(asNodeId(parent)).filter((id) => !ids.includes(id) && !leaving.includes(id)).length;
  return staying + ids.length + arriving.length <= LANE_SLOTS || { refuse: LANE_FULL };
};

/** Which parents take a drop, as a component of Stoat's preset: the canvas renders it, and an edit asks the dep it
 *  publishes before it puts anything in a container. Without the dep, a group takes any drop and a mark takes none,
 *  and a lane is a mark. */
export function LaneDrops({ scene }: PresetComponentProps) {
  useDepSource('canDropInto', () => laneCanDropInto(scene));
  return null;
}
