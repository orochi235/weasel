import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { sameStored } from '@weasel-js/storage';

type Bag = Record<string, unknown>;

const has = (bag: Bag, k: string): boolean => Object.hasOwn(bag, k);

/**
 * The keys of `ours` the reader moved, against `theirs`, the same keys in the source's order: those outside a longest
 * common subsequence of the two. Where several tie, the key the reader put earlier is the one taken as moved, as a
 * row dragged up past others is.
 */
function movedKeys(ours: readonly string[], theirs: readonly string[]): Set<string> {
  const longest = Array.from({ length: ours.length + 1 }, () => new Array<number>(theirs.length + 1).fill(0));
  for (let i = ours.length - 1; i >= 0; i--) {
    for (let j = theirs.length - 1; j >= 0; j--) {
      longest[i]![j] = ours[i] === theirs[j] ? longest[i + 1]![j + 1]! + 1 : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
    }
  }
  const moved = new Set<string>();
  let [i, j] = [0, 0];
  while (i < ours.length) {
    if (j < theirs.length && ours[i] === theirs[j]) { i++; j++; } else if (j >= theirs.length || longest[i + 1]![j]! >= longest[i]![j + 1]!) moved.add(ours[i++]!);
    else j++;
  }
  return moved;
}

/** The keys of `mine` carried from `from` to `to`, in the order the result holds them. */
function carriedKeys(mine: Bag, from: Bag, to: Bag): string[] {
  /** Not in the new source, and the reader's own: added, or changed before the source dropped it. Key order counts:
   *  a reader who only reordered keys has made an edit to carry. */
  const kept = (k: string): boolean => !has(to, k) && (!has(from, k) || !sameStored(getOwn(mine, k), getOwn(from, k)));
  const shared = (bag: Bag): string[] => Object.keys(bag).filter((k) => has(mine, k) && has(from, k));
  const keys = Object.keys(mine);
  const ours = shared(mine);
  const theirs = shared(from);
  if (ours.length !== theirs.length || ours.some((k, i) => k !== theirs[i])) {
    // The reader reordered: their order stands, and what the source added goes after it. A key they moved is theirs,
    // kept though the source dropped it.
    const moved = movedKeys(ours, theirs);
    return [...keys.filter((k) => has(to, k) || kept(k) || moved.has(k)), ...Object.keys(to).filter((k) => !has(from, k) && !has(mine, k))];
  }
  // A key the reader added stands where they put it, though the source added one of that name elsewhere.
  const placed = (k: string): boolean => !has(from, k) || kept(k);
  const order = Object.keys(to).filter((k) => (has(mine, k) && has(from, k)) || (!has(from, k) && !has(mine, k)));
  keys.forEach((k, i) => {
    if (!placed(k)) return;
    const before = keys.slice(0, i).reverse().find((p) => order.includes(p));
    order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, k);
  });
  return order;
}

/**
 * `mine`, an edit of `from`, as the same edit of `to`: a three-way merge of JSON values. Where the reader changed
 * nothing the result is `to`'s; where they did, theirs, down to the attribute. A list is one value. A node the
 * reader moved is their own from then on, and does not follow what the source did to it, a removal included: the
 * nodes moved are those outside a longest common subsequence of the reader's order and the source's, and where two
 * such orders tie, the one the reader put earlier is taken as moved.
 */
export function carry(mine: unknown, from: unknown, to: unknown): unknown {
  if (sameStored(mine, from)) return to;
  if (!isPlainObject(mine) || !isPlainObject(from) || !isPlainObject(to)) return mine;
  const out: Bag = {};
  for (const k of carriedKeys(mine, from, to)) {
    setOwn(out, k, !has(mine, k) ? getOwn(to, k) : has(from, k) && has(to, k) ? carry(getOwn(mine, k), getOwn(from, k), getOwn(to, k)) : getOwn(mine, k));
  }
  return out;
}
