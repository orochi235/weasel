/** How a list that folds is read: which items are branches, which are open, and which item is whose child. */
export interface TreeShape<T> {
  /** Whether `item` can open, its children shown or not. */
  isBranch(item: T): boolean;
  isOpen(item: T): boolean;
  /** Whether `child` is one of `parent`'s own children. */
  isChildOf(child: T, parent: T): boolean;
  /** Whether a branch can open or close now. A disabled one can't. Default: every branch. */
  canToggle?(item: T): boolean;
  /** The inline direction the rows read in. Under `'rtl'` Left opens and Right closes. Default `'ltr'`. */
  dir?: 'ltr' | 'rtl';
  /** Whether the highlight can land on `item`. The arrows pass over an item that can't. Default: every item. */
  canStop?(item: T): boolean;
}

/** What Right or Left does on one item of a tree: open or close it, move the highlight, or nothing (`handled` false).
 *  `at` null is a key the tree takes without moving. */
export type TreeKeyResult =
  | { handled: false }
  | { handled: true; toggle: number }
  | { handled: true; at: number | null };

/** The first of the open branch at `at`'s own children the highlight can land on, passing over those it can't and
 *  everything inside them, and never past the end of the branch; null with none. */
function firstOwnChild<T>(items: readonly T[], at: number, shape: TreeShape<T>, canStop: (item: T) => boolean): number | null {
  const branch = items[at]!;
  // The rows inside the branch passed so far, any of which may be the parent of the next.
  const inside: T[] = [];
  for (let j = at + 1; j < items.length; j++) {
    const row = items[j]!;
    if (shape.isChildOf(row, branch)) {
      if (canStop(row)) return j;
    } else if (!inside.some((p) => shape.isChildOf(row, p))) return null;
    inside.push(row);
  }
  return null;
}

/**
 * Right and Left on the item at `at`, the WAI-ARIA tree way: Right opens a closed branch, else steps to its first
 * child; Left closes an open branch, else steps to the parent. Mirrored under `dir: 'rtl'`. `items` are the rows
 * shown, in drawn order. Under `canStop`, Right steps to the first own child the highlight can land on, or takes the
 * key without moving where there is none, and Left to the nearest ancestor it can land on, or leaves the key alone.
 */
export function treeKey<T>(items: readonly T[], at: number, key: string, shape: TreeShape<T>): TreeKeyResult {
  const item = items[at];
  if (item === undefined) return { handled: false };
  const canToggle = shape.canToggle?.(item) ?? true;
  const canStop = shape.canStop ?? (() => true);
  const [opens, closes] = shape.dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  if (key === opens) {
    if (!shape.isBranch(item)) return { handled: false };
    if (!shape.isOpen(item)) return canToggle ? { handled: true, toggle: at } : { handled: true, at: null };
    return { handled: true, at: firstOwnChild(items, at, shape, canStop) };
  }
  if (key !== closes) return { handled: false };
  if (shape.isOpen(item) && canToggle) return { handled: true, toggle: at };
  const parentOf = (child: T): number => items.findIndex((p) => shape.isChildOf(child, p));
  let parent = parentOf(item);
  // A guard against a cycle in `isChildOf`: no chain of ancestors is longer than the rows.
  for (let hops = 0; parent >= 0 && !canStop(items[parent]!) && hops < items.length; hops++) parent = parentOf(items[parent]!);
  return parent < 0 || !canStop(items[parent]!) ? { handled: false } : { handled: true, at: parent };
}
