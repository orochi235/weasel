import { useLayoutEffect, useState } from 'react';
import { useDisabled } from '../../Disabled';
import { splitBarItems, type LineItem } from '../line/barItems';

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
  /** Those of `rest` the open menu holds: every one but those still in the lane, and none while it is shut. */
  menu: LineItem[];
  /** The items off the line to draw out of sight, in their bar form, so they can be measured: every one while the menu
   *  is shut, and while it is open, holding them, only one never measured. */
  lane: LineItem[];
  /** False while the fold is as it was, waiting: for an item to be measured, or for labels to finish shortening. */
  settled: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** Whether a bar's More menu is open, and what sets it: state the bar holds, since its fit scope waits on it too. */
export type BarMenuState = readonly [open: boolean, setOpen: (open: boolean) => void];

/** When {@link useBarFold} folds. */
export interface BarFolding {
  /** Unset, every item is on the line. */
  on: boolean;
  /** The step the bar's fit scope is at; 0 without one. */
  step?: number;
  /** The scope still has shorter forms to step the labels to, so nothing more folds. */
  hold?: boolean;
  menu: BarMenuState;
}

/**
 * Folds the items a bar's line has no room for into its More menu, and says whether that menu is open. While an item
 * has never been measured, or the labels have shorter forms to try and still overflow, the items already folded stay
 * folded, those before them stay on the line, and one that joined among them joins there, so what the bar tries moves
 * nothing already drawn, nor shuts the menu.
 */
export function useBarFold(items: readonly LineItem[], { on, step = 0, hold = false, menu: [open, setOpen] }: BarFolding, { sizes, more, room }: BarLengths): BarFold {
  const [held, setHeld] = useState<{ kept: number; folded: readonly string[] }>({ kept: Number.POSITIVE_INFINITY, folded: [] });
  const { disabled } = useDisabled();
  // A step's own lengths are read once it is drawn; until then `sizes` are the last step's.
  const [readAt, setReadAt] = useState(step);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the bar measures in this same commit
    setReadAt(step);
  }, [step]);
  const keys = items.map((item) => item.key);
  const measured = readAt === step && keys.every((key) => sizes.has(key));
  const fits = measured ? fitting(keys.map((key) => sizes.get(key)!), more, room) : 0;
  const settled = !on || (measured && (!hold || fits === Number.POSITIVE_INFINITY));
  let kept = items.length;
  if (on && settled) kept = Math.min(kept, fits);
  else if (on) {
    const first = keys.findIndex((key) => held.folded.includes(key));
    kept = first < 0 ? Math.min(kept, held.kept) : first;
  }
  const folded = keys.slice(kept);
  const same = folded.length === held.folded.length && folded.every((key, i) => key === held.folded[i]);
  const count = folded.length === 0 ? Number.POSITIVE_INFINITY : kept;
  if (settled && !(same && count === held.kept)) setHeld({ kept: count, folded });
  const { line, rest } = splitBarItems(items, kept);
  if (open && (disabled || (settled && rest.length === 0))) setOpen(false);
  const lane = on ? items.slice(line.length).filter((item) => !open || !sizes.has(item.key)) : [];
  const measuring = new Set(lane.map((item) => item.key));
  const menu = open ? rest.filter((item) => item.divider || !measuring.has(item.key)) : [];
  return { line, rest, menu, lane, settled, open, setOpen };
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
