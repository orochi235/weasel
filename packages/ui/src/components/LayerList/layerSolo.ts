import { soloChanges } from '@weasel-js/ui-input';
import type { LayerListItem } from './layerListProps';

/** A column of per-row toggles in a `LayerList`. */
export type ToggleColumn = 'visible' | 'locked';

const isOn = (item: LayerListItem, column: ToggleColumn): boolean =>
  column === 'visible' ? item.visible !== false : item.locked === true;

const hasToggle = (item: LayerListItem, column: ToggleColumn): boolean =>
  !item.fixed && (column === 'locked' || item.hideable !== false);

/**
 * What an Alt-click on `id`'s toggle in `column` changes: that layer alone on, every other layer off, or every
 * layer back on when it already was alone. Layers inside the one clicked keep their own state. Shown alone, a
 * layer's containers are shown with it, since a hidden container hides what it holds, and so are the rows it or a
 * container names in `dependsOn`; when one of those is hidden and has no toggle (fixed, or not hideable), the layer
 * cannot be shown, and nothing changes.
 */
export function soloLayer(items: readonly LayerListItem[], id: string, column: ToggleColumn): Record<string, boolean> {
  const states = new Map<string, boolean>();
  const rows = new Map<string, LayerListItem>();
  const keep = new Set<string>([id]);
  const needed: LayerListItem[] = [];
  const walk = (list: readonly LayerListItem[], path: readonly LayerListItem[]): void => {
    for (const item of list) {
      rows.set(item.id, item);
      if (hasToggle(item, column)) states.set(item.id, isOn(item, column));
      if (item.id === id) {
        if (column === 'visible') needed.push(...path, item);
      } else if (item.children) {
        walk(item.children, [...path, item]);
      }
    }
  };
  walk(items, []);
  const shown = new Map<string, LayerListItem>();
  for (const row of needed) {
    shown.set(row.id, row);
    for (const dep of row.dependsOn ?? []) {
      const other = rows.get(dep);
      if (other) shown.set(dep, other);
    }
  }
  shown.delete(id);
  for (const row of shown.values()) keep.add(row.id);
  const shut = [...shown.values()].some((row) => !hasToggle(row, column) && !isOn(row, column));
  return shut ? {} : soloChanges(states, keep);
}

/**
 * Reports a click on `id`'s toggle in `column`, turning it `on`, or with Alt what {@link soloLayer} changes. `report`
 * receives the layers that change, so a click that can change none reports nothing.
 */
export function reportToggle(
  items: readonly LayerListItem[], id: string, column: ToggleColumn, click: { on: boolean; alt: boolean },
  report: (changes: Record<string, boolean>) => void,
): void {
  const changes = click.alt ? soloLayer(items, id, column) : { [id]: click.on };
  if (Object.keys(changes).length > 0) report(changes);
}
