import type { ShortcutInput } from '@weasel-js/gestures';
import type { Display, Endless, InfinityText, UnitTable } from '@weasel-js/quantity';
import type { Grade } from '@weasel-js/registry';

/** A row that runs something when chosen. */
export interface MenuItemEntry {
  kind: 'item';
  key: string;
  label: string;
  /** Opaque to the model; each renderer knows what it can draw. */
  icon?: unknown;
  /** Keys a renderer draws as chips, or text it prints as written. */
  shortcut?: ShortcutInput | string;
  disabled?: boolean;
  /** Why a disabled row cannot be chosen: a sentence, or a symbolic code a renderer maps to words, such as
   *  `@weasel-js/routing`'s `ActionDisabledReason`. */
  disabledReason?: string;
  /** What the row does, in a sentence: a renderer shows it as a hint. */
  description?: string;
  /** How serious the row is: `'danger'` for one that destroys something. A renderer draws it in its grade's color. */
  grade?: Grade;
  /** `undefined` for a row with no on/off state. */
  checked?: boolean;
  /** A checked row that is one of a set held by exactly one, as an enum's options are: read as a radio row. */
  radio?: true;
  /** Letter that chooses this row from the keyboard, compared ignoring case. */
  access?: string;
  /** Where choosing the row goes; see `withLinks`. */
  href?: string;
  /** The row for the page that is open, or the place the reader is at. */
  current?: boolean;
  /** How many steps in from the panel's edge the row starts, in a menu that lists a tree. Default 0. */
  depth?: number;
  /** Choosing the row runs it and leaves the menu open, as editing a value row does. */
  keepOpen?: boolean;
  run(): void;
}

/** A rule between groups of rows. Never highlighted. */
export interface MenuSeparatorEntry {
  kind: 'separator';
  key: string;
}

/** A row that opens another level. */
export interface MenuSubmenuEntry {
  kind: 'submenu';
  key: string;
  label: string;
  icon?: unknown;
  /** Keys that do what the row stands for, drawn before its caret; see {@link MenuItemEntry.shortcut}. */
  shortcut?: ShortcutInput | string;
  disabled?: boolean;
  /** Why a disabled row cannot be chosen; see {@link MenuItemEntry.disabledReason}. */
  disabledReason?: string;
  /** What the row's submenu is for, in a sentence: a renderer shows it as a hint. */
  description?: string;
  /** How serious the row is: `'danger'` for one that destroys something. A renderer draws it in its grade's color. */
  grade?: Grade;
  /** Letter that opens this row from the keyboard, compared ignoring case. */
  access?: string;
  /** The color row this submenu is the picker of. A redraw carries the color held for that row to the row, or the
   *  picker, drawn in its place. */
  edits?: MenuColorEntry;
  entries: readonly MenuEntry[];
}

/** A row holding a number that is edited in place: the menu stays open while it changes. All of it is in the
 *  units shown. Its controller's `numberValue` is what it holds now. */
export interface MenuNumberEntry {
  kind: 'number';
  key: string;
  label: string;
  icon?: unknown;
  disabled?: boolean;
  /** Why a disabled row cannot be chosen; see {@link MenuItemEntry.disabledReason}. */
  disabledReason?: string;
  /** Letter that highlights this row from the keyboard, compared ignoring case. */
  access?: string;
  /** What it held when the menu opened. `undefined` for none. */
  value: number | undefined;
  min?: number;
  max?: number;
  /** What one step adds. Default 1. */
  step?: number;
  /** The unit after the value, as the unit catalog writes it: `'°'`, `'px'`. */
  suffix?: string;
  /** How the value shows, and reads back where it is typed. Default: every decimal it has. */
  display?: Display;
  /** The ends that stand for infinity, one step past `min` or `max`. */
  endless?: Endless;
  /** The word infinity shows as. Default `∞`. */
  infinity?: InfinityText;
  /** Units a renderer with a field reads typed, each mapped to the factor that turns a number in it into the
   *  unit shown: `{ mm: 0.1, cm: 1 }`. */
  accepts?: Readonly<UnitTable>;
  set(value: number): void;
  /** Leaves the row with no value. Absent, it cannot be emptied. */
  clear?(): void;
}

/** A row showing a color, edited from the menu when it has a `set`: the menu stays open while it changes. Its
 *  controller's `colorValue` is what it holds now. A renderer with no color picker draws it read-only. */
export interface MenuColorEntry {
  kind: 'color';
  key: string;
  label: string;
  disabled?: boolean;
  /** Why a disabled row cannot be chosen; see {@link MenuItemEntry.disabledReason}. */
  disabledReason?: string;
  /** Letter that highlights this row from the keyboard, compared ignoring case. */
  access?: string;
  /** What it held when the menu opened, a CSS color: `#rrggbb` or `#rrggbbaa`. `undefined` for none. */
  value: string | undefined;
  /** Offer opacity, and write `#rrggbbaa`. */
  alpha?: boolean;
  /** Absent, the row is read-only. */
  set?(value: string): void;
}

/** A row holding a line of text that is edited in place: the menu stays open while it changes. Its
 *  controller's `textValue` is what it holds now. A renderer with no text entry draws it read-only. */
export interface MenuTextEntry {
  kind: 'text';
  key: string;
  label: string;
  icon?: unknown;
  disabled?: boolean;
  /** Why a disabled row cannot be chosen; see {@link MenuItemEntry.disabledReason}. */
  disabledReason?: string;
  /** Letter that highlights this row from the keyboard, compared ignoring case. */
  access?: string;
  /** What it held when the menu opened. `undefined` for none. */
  value: string | undefined;
  /** The most characters it takes, in UTF-16 units; longer text is cut to it. */
  maxLength?: number;
  set(value: string): void;
}

/** One line of a menu. */
export type MenuEntry =
  | MenuItemEntry | MenuSeparatorEntry | MenuSubmenuEntry | MenuNumberEntry | MenuColorEntry | MenuTextEntry;

/** An entry the highlight can land on. */
export type MenuRowEntry = Exclude<MenuEntry, MenuSeparatorEntry>;

/** True for an entry the highlight can land on. */
export function isRow(e: MenuEntry): e is MenuRowEntry {
  return e.kind !== 'separator';
}

/** True for a row a click acts on: one not disabled, and for a color row, one with a `set` to write to. */
export function isChoosable(e: MenuEntry): e is MenuRowEntry {
  return e.kind !== 'separator' && !e.disabled && !(e.kind === 'color' && !e.set);
}

/**
 * The entries shown at `level`, following `stack` (the highlighted index at
 * each open level) down from `root`. Empty when the path does not lead to a
 * submenu.
 */
export function entriesAt(
  root: readonly MenuEntry[],
  stack: readonly (number | null)[],
  level: number,
): readonly MenuEntry[] {
  let entries = root;
  for (let i = 0; i < level; i++) {
    const at = stack[i];
    const e = at == null ? undefined : entries[at];
    if (e?.kind !== 'submenu') return [];
    entries = e.entries;
  }
  return entries;
}
