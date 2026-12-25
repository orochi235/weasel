import type { DragEvent, PointerEvent, ReactNode } from 'react';
import type { IconSpec } from '@weasel-js/icons';
import type { ShortcutInput } from '@weasel-js/gestures';

/** What every item on a {@link ToolRail} has: its id and the run it sits in. */
export interface ToolRailPlaced {
  /** Unique on the rail. */
  id: string;
  /** The run the item sits in. A group gathers its items where its first one sits; ungrouped items between
   *  groups run together; a rule divides each run from the next. */
  group?: string;
}

/** A button on a {@link ToolRail}. */
export interface ToolRailButton extends ToolRailPlaced {
  icon: IconSpec;
  label: string;
  /** What it does: the tooltip reads it in place of `label`. */
  description?: string;
  /** The key that presses it, which the button's chip and tooltip show and a stack's menu row draws. */
  shortcut?: ShortcutInput;
  /** Reads as current: `aria-current`, the pressed look, and the rail's tab stop. */
  active?: boolean;
  disabled?: boolean;
  /** Why it is disabled. Given, the button stays focusable and its tooltip says why; without one it is natively
   *  disabled. */
  disabledReason?: string;
  onPress(): void;
  onPointerDown?(e: PointerEvent<HTMLButtonElement>): void;
  /** Makes the button a drag source. */
  onDragStart?(e: DragEvent<HTMLButtonElement>): void;
  className?: string;
}

/** Buttons sharing one: it shows the active member, else the one last pressed, and a click opens a menu of all
 *  of them. The button takes the shown member's class, and its pointer and drag fields while that member is enabled. */
export interface ToolRailStack extends ToolRailPlaced {
  /** The members shown now. The rail remembers the stack's last-used member by its `id` only while it is handed the
   *  stack, so pass a stack hidden for a while with its remaining members, or none, and leave it out only to forget
   *  it. One member draws as that member's button, and none draws nothing. */
  members: readonly ToolRailButton[];
}

/** Anything else on the rail, drawn in place. Its controls keep tab stops of their own. */
export interface ToolRailSlot extends ToolRailPlaced {
  render(): ReactNode;
}

/** What a {@link ToolRail} holds. */
export type ToolRailItem = ToolRailButton | ToolRailStack | ToolRailSlot;

/** One rule-divided run of a rail. */
export interface RailRun {
  key: string;
  group?: string;
  items: ToolRailItem[];
}

/** A stack as the rail draws it: left out with no members, and its one member's button with one. */
function drawn(item: ToolRailItem): ToolRailItem | null {
  if (!isStack(item) || item.members.length > 1) return item;
  const [only] = item.members;
  return only ? { ...only, id: item.id, group: item.group } : null;
}

/** The rail's runs, in the order {@link ToolRailPlaced.group} gives them. An ungrouped run is keyed by the group
 *  before it, which no other ungrouped run follows, so its items keep their state as its first one comes and goes. */
export function railRuns(items: readonly ToolRailItem[]): RailRun[] {
  const runs: RailRun[] = [];
  const byGroup = new Map<string, RailRun>();
  for (const given of items) {
    const item = drawn(given);
    if (!item) continue;
    if (item.group == null) {
      const last = runs.at(-1);
      if (last && last.group === undefined) last.items.push(item);
      else runs.push({ key: last ? `after:${last.group}` : 'start', items: [item] });
      continue;
    }
    let run = byGroup.get(item.group);
    if (!run) {
      run = { key: `group:${item.group}`, group: item.group, items: [] };
      byGroup.set(item.group, run);
      runs.push(run);
    }
    run.items.push(item);
  }
  return runs;
}

export const isStack = (item: ToolRailItem): item is ToolRailStack => 'members' in item;
export const isSlot = (item: ToolRailItem): item is ToolRailSlot => 'render' in item;

/** Whether the item reads as current: a button that is active, or a stack holding one. */
export const isActive = (item: ToolRailItem): boolean =>
  isStack(item) ? item.members.some((m) => m.active) : !isSlot(item) && item.active === true;
