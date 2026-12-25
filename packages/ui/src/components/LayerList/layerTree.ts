import type { TreeDropTarget } from '../../dropTarget';
import type { LayerListItem, LayerMove } from './layerListProps';

type Items = readonly LayerListItem[];

/** Returns `items` with `move` applied, for a consumer that holds the tree as state. Layers the move leaves alone
 *  keep their identity. Throws when `move.parentId` is not in `items`, or is a moved layer or inside one. */
export function moveLayers(items: LayerListItem[], move: LayerMove): LayerListItem[] {
  const moving = new Set(move.ids);
  if (move.parentId !== null) {
    const parent = move.parentId;
    if (!findLayer(items, parent)) throw new Error(`moveLayers: no layer "${parent}" to move into`);
    const inMove = move.ids.some((id) => {
      const it = findLayer(items, id);
      return id === parent || (it?.children !== undefined && findLayer(it.children, parent) !== undefined);
    });
    if (inMove) throw new Error(`moveLayers: cannot move layers into "${parent}", which is among them`);
  }
  const taken = new Map<string, LayerListItem>();
  const lift = (list: LayerListItem[]): LayerListItem[] => {
    let changed = false;
    const out: LayerListItem[] = [];
    for (const it of list) {
      if (moving.has(it.id)) {
        taken.set(it.id, it);
        changed = true;
        continue;
      }
      const kids = it.children && lift(it.children);
      if (kids !== it.children) changed = true;
      out.push(kids === it.children ? it : { ...it, children: kids! });
    }
    return changed ? out : list;
  };
  const lifted = lift(items);
  const block = [...moving].flatMap((id) => taken.get(id) ?? []);
  const place = (list: LayerListItem[]): LayerListItem[] => {
    const at = Math.max(0, Math.min(list.length, move.index));
    return [...list.slice(0, at), ...block, ...list.slice(at)];
  };
  if (move.parentId === null) return place(lifted);
  const into = (list: LayerListItem[]): LayerListItem[] => {
    let changed = false;
    const out = list.map((it) => {
      if (it.id === move.parentId) {
        changed = true;
        return { ...it, children: place(it.children ?? []) };
      }
      const kids = it.children && into(it.children);
      if (kids === it.children) return it;
      changed = true;
      return { ...it, children: kids! };
    });
    return changed ? out : list;
  };
  return into(lifted);
}

export function collectCollapsed(
  items: Items,
  isCollapsed: (item: LayerListItem) => boolean,
  into = new Set<string>(),
): Set<string> {
  for (const item of items) {
    if (isCollapsed(item)) into.add(item.id);
    if (item.children) collectCollapsed(item.children, isCollapsed, into);
  }
  return into;
}

/** Every layer that holds children, even none yet, shown or folded away, in list order. */
export function branchIds(items: Items, into: string[] = []): string[] {
  for (const item of items) {
    if (item.children) {
      into.push(item.id);
      branchIds(item.children, into);
    }
  }
  return into;
}

export function findLayer(items: Items, id: string): LayerListItem | undefined {
  for (const it of items) {
    if (it.id === id) return it;
    const hit = it.children && findLayer(it.children, id);
    if (hit) return hit;
  }
  return undefined;
}

/** The layers holding `id`'s, outermost first; empty at the top level or when `id` is not in `items`. */
export function ancestorIds(items: Items, id: string, path: readonly string[] = []): string[] {
  for (const it of items) {
    if (it.id === id) return [...path];
    const hit = it.children && ancestorIds(it.children, id, [...path, it.id]);
    if (hit && hit.length > 0) return hit;
  }
  return [];
}

/** Whether `id`'s layer is locked or sits inside one that is. */
export function underLock(items: Items, id: string): boolean {
  for (const it of items) {
    if (it.id === id) return it.locked === true;
    if (it.children && findLayer(it.children, id)) return it.locked === true || underLock(it.children, id);
  }
  return false;
}

function siblingsAt(items: Items, parentId: string | null): Items {
  return parentId === null ? items : (findLayer(items, parentId)?.children ?? []);
}

/** A drop of `ids` at `target`, whose index counts them, as the move it makes, whose index does not. */
export function moveOf(items: Items, ids: readonly string[], target: TreeDropTarget): LayerMove {
  const moving = new Set(ids);
  const before = siblingsAt(items, target.parentId).slice(0, target.index).filter((it) => moving.has(it.id)).length;
  return { ids: [...ids], parentId: target.parentId, index: target.index - before };
}

/**
 * Whether dropping `ids` at `target` would cross a fixed row: a wall no drop crosses, at any depth.
 *
 * In the list the drop lands in, a row moving among its own siblings stays between the walls it started between,
 * and a row from elsewhere lands between the outermost walls, never past a fixed row at either end. A row from
 * another list is also held by the walls of the deepest list holding both its place and the drop's: there, the row
 * holding the source (or the source) and the row holding the drop (or the drop's gap) may have no fixed row between
 * them. An end inside a fixed row of that list is exempt, so a layer moves from one page (a fixed row with children)
 * to another past a third, or from the pasteboard onto a page.
 */
export function crossesWall(items: Items, ids: readonly string[], target: TreeDropTarget): boolean {
  if (crossesWallIn(items, ids, target)) return true;
  const to = target.parentId === null ? [] : [...ancestorIds(items, target.parentId), target.parentId];
  return ids.some((id) => {
    const from = findLayer(items, id) ? ancestorIds(items, id) : undefined;
    return from !== undefined && crossesWallAbove(items, id, from, to, target.index);
  });
}

/** The walls of the deepest list common to `id`'s place (inside the layers `from`) and a drop at `index` of the
 *  list inside the layers `to`, for a row whose list is not the drop's. */
function crossesWallAbove(items: Items, id: string, from: readonly string[], to: readonly string[], index: number): boolean {
  if (from.length === to.length && from.every((up, i) => up === to[i])) return false;
  let depth = 0;
  while (depth < from.length && depth < to.length && from[depth] === to[depth]) depth++;
  const list = siblingsAt(items, depth === 0 ? null : from[depth - 1]!);
  const at = (rowId: string) => list.findIndex((it) => it.id === rowId);
  const source = depth < from.length ? at(from[depth]!) : at(id);
  const holder = depth < to.length ? at(to[depth]!) : -1;
  // An end inside a fixed row of this list: a page, which holds what is moved between pages.
  if ((depth < from.length && list[source]?.fixed) || (holder >= 0 && list[holder]?.fixed)) return false;
  const between = (lo: number, hi: number) => list.slice(lo, hi).some((it) => it.fixed);
  if (holder >= 0) return between(Math.min(source, holder) + 1, Math.max(source, holder));
  return index > source ? between(source + 1, index) : between(index, source);
}

/** The walls of the list the drop lands in. */
function crossesWallIn(items: Items, ids: readonly string[], target: TreeDropTarget): boolean {
  const sibs = siblingsAt(items, target.parentId);
  const walls = sibs.flatMap((it, i) => (it.fixed ? [i] : []));
  if (walls.length === 0) return false;
  const moving = new Set(ids);
  const segment = (i: number) => walls.filter((w) => w < i).length;
  const at = segment(target.index);
  const own = sibs.flatMap((it, i) => (moving.has(it.id) ? [i] : []));
  if (own.some((i) => segment(i) !== at)) return true;
  if (own.length === ids.length) return false;
  let lead = 0;
  while (sibs[lead]?.fixed) lead++;
  let trail = 0;
  while (sibs[sibs.length - 1 - trail]?.fixed) trail++;
  return target.index < lead || target.index > sibs.length - trail;
}
