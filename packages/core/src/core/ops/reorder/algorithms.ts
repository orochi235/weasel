/**
 * Pure reorder primitives. All operate on a flat ordered id list (z-order:
 * index 0 = bottom, last = top) and return a new list. Stable: relative
 * order of moved ids is preserved.
 */

function partition(list: string[], moving: string[]): { kept: string[]; movedInOrder: string[] } {
  const movingSet = new Set(moving);
  const kept: string[] = [];
  const movedInOrder: string[] = [];
  for (const id of list) {
    if (movingSet.has(id)) movedInOrder.push(id);
    else kept.push(id);
  }
  return { kept, movedInOrder };
}

/** `list` with each of `ids` one step later (nearer the front), a run of them moving as a block. */
export function bringForward(list: string[], ids: string[]): string[] {
  const movingSet = new Set(ids);
  const out = list.slice();
  // Walk from top down; each moving id swaps up by one if its upper neighbor
  // is not also moving (prevents block from running into itself).
  for (let i = out.length - 2; i >= 0; i--) {
    if (movingSet.has(out[i]) && !movingSet.has(out[i + 1])) {
      const tmp = out[i];
      out[i] = out[i + 1];
      out[i + 1] = tmp;
    }
  }
  return out;
}

/** `list` with each of `ids` one step earlier (nearer the back), a run of them moving as a block. */
export function sendBackward(list: string[], ids: string[]): string[] {
  const movingSet = new Set(ids);
  const out = list.slice();
  for (let i = 1; i < out.length; i++) {
    if (movingSet.has(out[i]) && !movingSet.has(out[i - 1])) {
      const tmp = out[i];
      out[i] = out[i - 1];
      out[i - 1] = tmp;
    }
  }
  return out;
}

/** `list` with `ids` moved to its end (the front), in their own order. */
export function bringToFront(list: string[], ids: string[]): string[] {
  const { kept, movedInOrder } = partition(list, ids);
  return [...kept, ...movedInOrder];
}

/** `list` with `ids` moved to its start (the back), in their own order. */
export function sendToBack(list: string[], ids: string[]): string[] {
  const { kept, movedInOrder } = partition(list, ids);
  return [...movedInOrder, ...kept];
}

export function moveToIndex(list: string[], ids: string[], index: number): string[] {
  const { kept, movedInOrder } = partition(list, ids);
  const clamped = Math.max(0, Math.min(kept.length, index));
  return [...kept.slice(0, clamped), ...movedInOrder, ...kept.slice(clamped)];
}

/**
 * `children` with `step` run over each layer's siblings apart, siblings on other layers keeping their slots: paint order
 * is layer-major, so a step passes the next sibling on the same layer. `layerOf` answering `undefined` throughout (a
 * store with no layers) runs it over the list whole. The one partition the reorder op and its predicates share.
 */
export function perLayer(
  children: readonly string[],
  layerOf: (id: string) => string | undefined,
  step: (siblings: string[]) => string[],
): string[] {
  const out = children.slice();
  for (const indices of layerSlots(children, layerOf)) {
    const after = step(indices.map((i) => children[i]!));
    indices.forEach((slot, k) => { out[slot] = after[k]!; });
  }
  return out;
}

/** Each layer's slots in `children`, in order. */
function layerSlots(children: readonly string[], layerOf: (id: string) => string | undefined): number[][] {
  const slots = new Map<string | undefined, number[]>();
  children.forEach((id, i) => {
    const layer = layerOf(id);
    const held = slots.get(layer);
    if (held) held.push(i);
    else slots.set(layer, [i]);
  });
  return [...slots.values()];
}

function canStepForward(list: readonly string[], ids: readonly string[]): boolean {
  const movingSet = new Set(ids);
  for (let i = 0; i < list.length - 1; i++) {
    if (movingSet.has(list[i]!) && !movingSet.has(list[i + 1]!)) return true;
  }
  return false;
}

function canStepBackward(list: readonly string[], ids: readonly string[]): boolean {
  const movingSet = new Set(ids);
  for (let i = 1; i < list.length; i++) {
    if (movingSet.has(list[i]!) && !movingSet.has(list[i - 1]!)) return true;
  }
  return false;
}

/** Whether `can` holds for some layer's siblings in `list`, or for `list` whole without `layerOf`. */
function onSomeLayer(
  list: readonly string[],
  ids: readonly string[],
  layerOf: ((id: string) => string | undefined) | undefined,
  can: (siblings: readonly string[], ids: readonly string[]) => boolean,
): boolean {
  if (!layerOf) return can(list, ids);
  return layerSlots(list, layerOf).some((indices) => can(indices.map((i) => list[i]!), ids));
}

/**
 * Whether bringing `ids` forward would change `list`: at least one id in it has a sibling that is not moving above it.
 * A run of moving ids at the top cannot move. With `layerOf`, the answer is the reorder op's (`createReorderOp`,
 * `reorderSiblings`), which steps each id past the next sibling on its own layer; a toolbar gating that op passes the
 * layer read, `(id) => scene.get(id)?.layer`. Without it, the answer is the flat `bringForward`'s.
 *
 * Use this to drive button-disabled state in toolbars / menus so the user
 * never fires a no-op reorder onto the undo stack.
 */
export function canBringForward(
  list: readonly string[], ids: readonly string[], layerOf?: (id: string) => string | undefined,
): boolean {
  return onSomeLayer(list, ids, layerOf, canStepForward);
}

/** Whether sending `ids` backward would change `list`, read as {@link canBringForward} reads a step forward. */
export function canSendBackward(
  list: readonly string[], ids: readonly string[], layerOf?: (id: string) => string | undefined,
): boolean {
  return onSomeLayer(list, ids, layerOf, canStepBackward);
}
