import type { ModelPoint } from './layerTypes';

/**
 * Where `item`, last seen at `index` in a list of `count`, sits in `items` now: found by its `id` where it has one, and
 * null where none has it; else by identity, else at `index` while the list keeps its length (a consumer that copies its
 * items), else null, when it can no longer be told apart.
 */
export function trackedIndex<T extends { readonly id?: string }>(items: readonly T[], item: T, index: number, count: number): number | null {
  if (item.id !== undefined) {
    const at = items.findIndex((other) => other.id === item.id);
    return at === -1 ? null : at;
  }
  const at = items.indexOf(item);
  if (at !== -1) return at;
  return items.length === count && index < count ? index : null;
}

/**
 * Where a drag puts the point that sat at `start` when the pointer pressed at `press` and is now at `model`: moved by
 * the pointer's travel, so the press's offset from the point holds and a pointer back at its press puts it back exactly.
 */
export function draggedTo(start: ModelPoint, press: ModelPoint, model: ModelPoint): ModelPoint {
  return { x: start.x + (model.x - press.x), y: start.y + (model.y - press.y) };
}
