import type { ModelPoint } from './layerTypes';

/**
 * Where `item`, last seen at `index` in a list of `count`, sits in `items` now: found by identity, else at `index`
 * while the list keeps its length (a consumer that copies its items), else null, when it can no longer be told apart.
 */
export function trackedIndex<T>(items: readonly T[], item: T, index: number, count: number): number | null {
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
