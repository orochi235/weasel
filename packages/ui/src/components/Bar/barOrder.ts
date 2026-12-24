import { createContext, useContext } from 'react';
import { moveItems } from '@weasel-js/ui-input';
import { isPrefLeaf, resolveOrder, type PrefGroup, type PrefLeaf, type PrefOrder } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';

/** Marks a bar's DOM unit a reorder can move, with the unit's key inside its container. */
export const BAR_UNIT = 'data-bar-unit';

/** The container path of the unit it sits on: `''` at the bar's top level, else a group's or an `actions` leaf's path. */
export const BAR_IN = 'data-bar-in';

/** Marks the root of a bar whose units a reorder moves, so one nested in another's unit keeps its own to itself. */
export const BAR_ROOT = 'data-bar-root';

/** True where the bar marks the units a reorder moves: set by `Bar`, and off inside what opens from a button. */
export const BarMarkContext = createContext(false);

/** Whether the buttons of an `actions` run carry unit marks here. */
export const useBarMarks = (): boolean => useContext(BarMarkContext);

/** The last segment of `path`: a unit's key inside its container. */
export const barUnitKey = (path: string): string => path.slice(path.lastIndexOf('.') + 1);

/** `order` with `container`'s list set to `keys`, the entry at index `from` moved to gap `to`, counted before it is
 *  taken out: 0 before the first key, `keys.length` after the last. `order` itself where `from` is not one of `keys`'
 *  indices or `to` not one of their gaps. */
export function movedOrder(order: PrefOrder, container: string, keys: readonly string[], from: number, to: number): PrefOrder {
  const within = (i: number, n: number): boolean => Number.isInteger(i) && i >= 0 && i < n;
  if (!within(from, keys.length) || !within(to, keys.length + 1)) return order;
  return { ...order, [container]: moveItems(keys, [from], to) };
}

/** The child keys of the group at `container` in `group`, in its order; undefined where no group sits there. */
export function childKeysAt(group: PrefGroup, container: string): string[] | undefined {
  let at: PrefGroup | PrefLeaf | undefined = group;
  for (const key of container === '' ? [] : container.split('.')) {
    at = at === undefined || isPrefLeaf(at) || !Object.hasOwn(at.children, key) ? undefined : at.children[key];
  }
  return at === undefined || isPrefLeaf(at) ? undefined : Object.keys(at.children);
}

/** The key inside `container` of a unit marked in `at` with key `own`: its own key, the key of the group or run of
 *  `container`'s it sits in, or null outside `container`. */
export function keyIn(container: string, at: string, own: string): string | null {
  if (at === container) return own;
  const prefix = container === '' ? '' : `${container}.`;
  if (at === '' || !at.startsWith(prefix)) return null;
  const rest = at.slice(prefix.length);
  const dot = rest.indexOf('.');
  return dot < 0 ? rest : rest.slice(0, dot);
}

/** Where a reorder finds a unit: its container and its key there. */
export interface UnitPlace {
  in: string;
  unit: string;
}

/** Every child key of a container, or undefined for one whose drawn units are the whole list. */
export type KeysOf = (container: string) => readonly string[] | undefined;

/** `keysOf`'s lists in the order `order` gives them. */
export function orderedKeysOf(order: PrefOrder | undefined, keysOf: KeysOf | undefined): KeysOf {
  return (container) => {
    const keys = keysOf?.(container);
    return keys && resolveOrder(keys, order && getOwn(order, container), 'schema');
  };
}

/**
 * `list` with its units in `order`, each container's among the places its own hold, those of a container inside it
 * moving as one. What has no place, or a key `keysOf` does not list, stays where it is.
 */
export function orderUnits<T extends { at?: UnitPlace }>(list: readonly T[], order: PrefOrder | undefined, keysOf: KeysOf, container = ''): readonly T[] {
  if (order === undefined) return list;
  const runs: { key: string | null; items: readonly T[] }[] = [];
  for (const item of list) {
    const key = item.at === undefined ? null : keyIn(container, item.at.in, item.at.unit);
    const last = runs.at(-1);
    if (last && key !== null && last.key === key) last.items = [...last.items, item];
    else runs.push({ key, items: [item] });
  }
  for (const run of runs) {
    if (run.key === null || run.items.every((item) => item.at?.in === container)) continue;
    run.items = orderUnits(run.items, order, keysOf, container === '' ? run.key : `${container}.${run.key}`);
  }
  const full = keysOf(container);
  const moves = ({ key }: { key: string | null }): boolean => key !== null && (full === undefined || full.includes(key));
  const sorted = resolveOrder(runs.filter(moves), full ?? getOwn(order, container), 'schema', (run) => run.key!).values();
  return runs.flatMap((run) => (moves(run) ? sorted.next().value! : run).items);
}
