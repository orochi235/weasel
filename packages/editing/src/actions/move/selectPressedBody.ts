import { asNodeId, type NodeId } from '@weasel-js/core';
import { pressTarget } from '@weasel-js/core/engine';
import type { InvocationCtx } from '@weasel-js/routing';
import type {} from '@weasel-js/core';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

/**
 * Select the body a drag was pressed on when the dispatcher classified it unselected, as `select.pick` does with no
 * modifiers, so a move or a clone acts on the node pressed under any tool, not only one that selects on press.
 */
export function selectPressedBody(ctx: InvocationCtx): void {
  const { hitAt, selection, scene } = ctx.deps;
  if (!hitAt || !selection || !scene) return;
  const hit = hitAt(ctx.drag?.start ?? ctx.world);
  if (hit?.bodyTarget !== 'unselected-body' || hit.id === undefined) return;
  const node = (id: string) => scene.get(asNodeId(id));
  const target = pressTarget(
    { getParent: (id) => node(id)?.parent ?? null, getNode: node }, hit.id, ctx.deps.enteredGroup?.get() ?? null,
  ) as NodeId;
  if (selection.get().includes(target)) return;
  selection.applyClick(target, NO_MODS);
}
