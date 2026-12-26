import type { ReorderItem, UseReorderDragListOptions } from './useReorderDragList';

/**
 * The half-open run of indices a row at `sourceIndex` may be dropped into:
 * bounded by the nearest locked row above and below it, and by the edges of its
 * own group, so a locked row or another group's row is a wall in both directions
 * rather than a global ceiling.
 */
export function unlockedSegment(items: readonly ReorderItem[], sourceIndex: number): [number, number] {
  const group = items[sourceIndex]?.group;
  const wall = (it: ReorderItem | undefined) => !!it && (it.locked === true || it.group !== group);
  let lo = 0;
  for (let i = sourceIndex - 1; i >= 0; i--) {
    if (wall(items[i])) { lo = i + 1; break; }
  }
  let hi = items.length;
  for (let i = sourceIndex + 1; i < items.length; i++) {
    if (wall(items[i])) { hi = i; break; }
  }
  return [lo, hi];
}

/** Marks a child of a reorderable list's container that is not one of its rows, such as an overlay drawn among them,
 *  unless the list's `rowSelector` names it. */
export const REORDER_SKIP = 'data-reorder-skip';

export function rowElements(
  container: HTMLElement,
  { rowSelector, groupSelector }: Pick<UseReorderDragListOptions, 'rowSelector' | 'groupSelector'>,
): HTMLElement[] {
  const children = Array.from(container.children)
    .filter((el) => !el.hasAttribute(REORDER_SKIP) || (rowSelector !== undefined && el.matches(rowSelector)));
  const rows = groupSelector
    ? children.flatMap((el) => (el.matches(groupSelector) ? Array.from(el.children) : [el]))
    : children;
  return (rowSelector ? rows.filter((el) => el.matches(rowSelector)) : rows) as HTMLElement[];
}

/** What a drag of the row at `index` carries: the selection within its segment if the row is selected, else the row. */
export function draggedIdsFor(
  items: readonly ReorderItem[],
  selectedIds: readonly string[],
  id: string,
  index: number,
): string[] {
  const [lo, hi] = unlockedSegment(items, index);
  return (selectedIds.includes(id) ? [...selectedIds] : [id]).filter((x) => {
    const i = items.findIndex((it) => it.id === x);
    return i >= lo && i < hi;
  });
}

/** Where `ids` stand in `items`; an id not there is left out. */
export function indicesOf(items: readonly ReorderItem[], ids: readonly string[]): number[] {
  return ids.map((id) => items.findIndex((it) => it.id === id)).filter((i) => i >= 0);
}
