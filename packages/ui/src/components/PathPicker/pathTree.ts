// The items of a `PathPicker` as the tree their `parent`s make. Pure.

/** What the tree is read from. */
export interface PathNode {
  value: string;
  /** The `value` of the one it sits under. One that names no item, or leads back to this one, is at the top. */
  parent?: string;
}

/** `value`'s item and those above it, the top one first; empty for a `value` no item has. */
export function pathTo<T extends PathNode>(items: readonly T[], value: string): T[] {
  const of = new Map(items.map((item) => [item.value, item]));
  const path: T[] = [];
  for (let at = of.get(value); at && !path.includes(at); at = at.parent === undefined ? undefined : of.get(at.parent)) path.unshift(at);
  return path;
}

/** The items in the order a tree lists them, each parent before what is under it, with how far down each is. */
export function treeOf<T extends PathNode>(items: readonly T[]): { item: T; depth: number }[] {
  const depths = new Map(items.map((item) => [item, pathTo(items, item.value).length - 1]));
  // Around a loop of parents each has a path, and none is at the top.
  const isTop = (item: T): boolean => depths.get(item) === 0 || !pathIsRooted(items, item);
  const out: { item: T; depth: number }[] = [];
  const met = new Set<T>();
  const add = (item: T, depth: number): void => {
    if (met.has(item)) return;
    met.add(item);
    out.push({ item, depth });
    for (const each of items) if (each.parent === item.value) add(each, depth + 1);
  };
  for (const item of items) if (isTop(item)) add(item, 0);
  return out;
}

/** Whether the parents of `item` end at one with none. */
function pathIsRooted<T extends PathNode>(items: readonly T[], item: T): boolean {
  const { parent } = pathTo(items, item.value)[0]!;
  return parent === undefined || !items.some(({ value }) => value === parent);
}
