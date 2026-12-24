import { useState } from 'react';
import { useDisabled } from '../Disabled';
import { splitBarItems, type LineItem } from './barItems';

// A bar's room is a whole number of pixels and its cells are not.
const SLACK = 0.5;

/** The length of a bar's line inside its padding, and the gap between two items on it. */
export interface BarRoom {
  size: number;
  gap: number;
}

/** A bar's lengths along its line, as last measured. */
export interface BarLengths {
  /** Each item's, by key: one never measured is missing. */
  sizes: ReadonlyMap<string, number>;
  /** The More button's, 0 until it has been drawn. */
  more: number;
  room: BarRoom;
}

/** Which of a bar's items are on its line, and where the others are drawn. */
export interface BarFold {
  line: LineItem[];
  /** What the More button opens. */
  rest: LineItem[];
  /** The items off the line to draw out of sight, in their bar form, so they can be measured: every one while the menu
   *  is shut, and while it is open, holding them, only one never measured. */
  lane: LineItem[];
  /** False while an item has yet to be measured, which leaves the fold as it was. */
  settled: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}

/**
 * Folds the items a bar's line has no room for into its More menu, and says whether that menu is open. While an item
 * has never been measured the items already folded stay folded, those before them stay on the line, and one that joined
 * among them joins there, so measuring it moves nothing already drawn. Unless `on`, every item is on the line.
 */
export function useBarFold(items: readonly LineItem[], on: boolean, { sizes, more, room }: BarLengths): BarFold {
  const [held, setHeld] = useState<{ kept: number; folded: readonly string[] }>({ kept: Number.POSITIVE_INFINITY, folded: [] });
  const [open, setOpen] = useState(false);
  const { disabled } = useDisabled();
  const keys = items.map((item) => item.key);
  const settled = !on || keys.every((key) => sizes.has(key));
  let kept = items.length;
  if (on && settled) kept = Math.min(kept, fitting(keys.map((key) => sizes.get(key)!), more, room));
  else if (on) {
    const first = keys.findIndex((key) => held.folded.includes(key));
    kept = first < 0 ? Math.min(kept, held.kept) : first;
  }
  const folded = keys.slice(kept);
  const same = folded.length === held.folded.length && folded.every((key, i) => key === held.folded[i]);
  const count = folded.length === 0 ? Number.POSITIVE_INFINITY : kept;
  if (settled && !(same && count === held.kept)) setHeld({ kept: count, folded });
  const { line, rest } = splitBarItems(items, kept);
  if (open && (disabled || rest.length === 0)) setOpen(false);
  const lane = on ? items.slice(line.length).filter((item) => !open || !sizes.has(item.key)) : [];
  return { line, rest, lane, settled, open, setOpen };
}

/** How many items of lengths `sizes`, from the first, fit in `room` beside a More button `more` long: infinite where
 *  every one does without it. */
export function fitting(sizes: readonly number[], more: number, room: BarRoom): number {
  const all = sizes.reduce((sum, size, i) => sum + size + (i > 0 ? room.gap : 0), 0);
  if (all <= room.size + SLACK) return Number.POSITIVE_INFINITY;
  let used = more;
  let count = 0;
  for (const size of sizes) {
    used += size + room.gap;
    if (used > room.size + SLACK) break;
    count++;
  }
  return count;
}
