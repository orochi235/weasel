import type { LayoutDragged, LayoutDrop } from '@weasel-js/core';
import { defaultCenterOf } from '../sequence';

/** One drop of `members`, in that order, each probed at the center of the pose the drag proposes. */
export function dropOf<TPose>(...members: LayoutDragged<TPose>[]): LayoutDrop<TPose> {
  return { members: members.map((m) => ({ ...m, probe: defaultCenterOf(m.pose) })) };
}
