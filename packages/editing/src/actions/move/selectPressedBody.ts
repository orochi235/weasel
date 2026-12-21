import { asNodeId, type NodeId } from '@weasel-js/core';
import { pressTarget } from '@weasel-js/core/engine';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type {} from '@weasel-js/core';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

/**
 * Select the body a drag was pressed on when the dispatcher classified it unselected, as `select.pick` does with no
 * modifiers, so a move or a clone acts on the node pressed under any tool, not only one that selects on press. A press
 * on an affordance (a handle, an anchor, a layer's marker) is not a body press and selects nothing. Returns what puts
 * the selection back, for a start that then declines and leaves the drag to the next candidate.
 */
export function selectPressedBody(ctx: InvocationCtx): () => void {
  const { hitAt, selection, scene } = ctx.deps;
  if (!hitAt || !selection || !scene || ctx.drag?.affordance) return NOTHING;
  const hit = hitAt(ctx.drag?.start ?? ctx.world);
  if (hit?.bodyTarget !== 'unselected-body' || hit.id === undefined) return NOTHING;
  const node = (id: string) => scene.get(asNodeId(id));
  const target = pressTarget(
    { getParent: (id) => node(id)?.parent ?? null, getNode: node }, hit.id, ctx.deps.enteredGroup?.get() ?? null,
  ) as NodeId;
  const before = [...selection.get()];
  if (before.includes(target)) return NOTHING;
  selection.applyClick(target, NO_MODS);
  return () => { selection.set(before); };
}

const NOTHING = (): void => {};

/**
 * Runs `start` with the pressed body selected ({@link selectPressedBody}). When `start` declines, answering `null`,
 * or throws, the selection goes back to what it was before the press: no gesture is left to own the change.
 */
export function startOnPressedBody(ctx: InvocationCtx, start: () => OngoingHandle | null): OngoingHandle {
  const restore = selectPressedBody(ctx);
  let handle: OngoingHandle | null;
  try {
    handle = start();
  } catch (err) {
    restore();
    throw err;
  }
  if (handle !== null) return handle;
  restore();
  return {};
}
