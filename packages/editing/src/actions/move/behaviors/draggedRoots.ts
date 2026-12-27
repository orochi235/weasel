import type { GestureContext } from '@weasel-js/core/engine';
import { outermost } from '@weasel-js/select';

/** The dragged nodes still in the scene that no other dragged one holds: each is placed, and the rest ride inside it. */
export function draggedRoots<TPose>(ctx: GestureContext<TPose>): readonly string[] {
  return outermost(ctx.draggedIds.filter((id) => ctx.adapter.getNode(id) !== undefined), (id) => ctx.adapter.getParent(id));
}
