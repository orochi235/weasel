import { soloChanges } from '@weasel-js/ui-input';
import type { LayerListItem } from './layerListProps';

/** A column of per-row toggles in a `LayerList`. */
export type ToggleColumn = 'visible' | 'locked';

const isOn = (item: LayerListItem, column: ToggleColumn): boolean =>
  column === 'visible' ? item.visible !== false : item.locked === true;

const hasToggle = (item: LayerListItem, column: ToggleColumn): boolean =>
  !item.fixed && (column === 'locked' || item.hideable !== false);

/** A row and the rows it is nested in, outermost first. */
interface PlacedRow {
  item: LayerListItem;
  path: readonly LayerListItem[];
}

function placedRows(items: readonly LayerListItem[]): Map<string, PlacedRow> {
  const rows = new Map<string, PlacedRow>();
  const walk = (list: readonly LayerListItem[], path: readonly LayerListItem[]): void => {
    for (const item of list) {
      rows.set(item.id, { item, path });
      if (item.children) walk(item.children, [...path, item]);
    }
  };
  walk(items, []);
  return rows;
}

/** `ids` and every row that must show for them to: the rows each is nested in and those it names in `dependsOn`, and
 *  what those need in turn. An id no row has is left out. */
function withNeeds(ids: Iterable<string>, rows: ReadonlyMap<string, PlacedRow>): Set<string> {
  const needed = new Set<string>();
  const next = [...ids];
  for (let id = next.pop(); id !== undefined; id = next.pop()) {
    const row = rows.get(id);
    if (!row || needed.has(id)) continue;
    needed.add(id);
    next.push(...row.path.map((around) => around.id), ...(row.item.dependsOn ?? []));
  }
  return needed;
}

/**
 * What an Alt-click on `id`'s toggle in `column` changes: that layer alone on, every other layer off, or every
 * layer back on when it already was alone. Layers inside the one clicked keep their own state. Shown alone, a layer is
 * shown with every row it needs: the containers around it, the rows it names in `dependsOn`, and what each of those
 * needs in turn; and with what the layers showing inside it need. When a row the layer itself needs is hidden and has
 * no toggle (fixed, or not hideable), the layer cannot be shown, and nothing changes.
 */
export function soloLayer(items: readonly LayerListItem[], id: string, column: ToggleColumn): Record<string, boolean> {
  const rows = placedRows(items);
  const states = new Map<string, boolean>();
  const showing: string[] = [];
  for (const { item, path } of rows.values()) {
    const depth = path.findIndex((around) => around.id === id);
    if (depth === -1) {
      if (hasToggle(item, column)) states.set(item.id, isOn(item, column));
    } else if ([...path.slice(depth + 1), item].every((row) => isOn(row, column))) {
      showing.push(item.id);
    }
  }
  if (column === 'locked') return soloChanges(states, new Set([id]));
  const needed = withNeeds([id], rows);
  const shut = [...needed].some((needs) => {
    const { item } = rows.get(needs)!;
    return needs !== id && !hasToggle(item, column) && !isOn(item, column);
  });
  return shut ? {} : soloChanges(states, withNeeds([id, ...showing], rows));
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
