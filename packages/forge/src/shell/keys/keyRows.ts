import {
  type Action,
  type ActionsRegistry,
  actionBindings,
  type GestureBinding,
  type GestureSpec,
  keymapLeaderId,
  type KeymapDef,
  keySpecShortcut,
} from '@weasel-js/core';
import type { useLabEntries } from '@weasel-js/labkit';
import { formatShortcut, SHORTCUT_LEADER_SEPARATOR } from '@weasel-js/gestures';
import { describeGesture, keySpecShortcuts, overriddenBindings, perKeycap, runnableBindings } from '@weasel-js/routing';

/** What a binding's chip says: the keys for a keystroke, words for any other gesture, its modifiers and direction
 *  among them (`Shift-click`, `Scroll up`), and for a key no chip can draw (`Ctrl-1`). */
export function describeBinding(spec: GestureSpec): string {
  const pressed = spec.kind === 'key' ? formatShortcut(keySpecShortcut(spec)) : undefined;
  return pressed ?? describeGesture(spec) ?? spec.kind[0]!.toUpperCase() + spec.kind.slice(1);
}

/** One registered action and every way to trigger it: `keys` are keystroke chips, `others` the rest. */
export interface KeyRow {
  id: string;
  label: string;
  group: string;
  keys: readonly string[];
  others: readonly string[];
}

/** The keymaps among the lab's installed entries, each with the leader that opens it. */
export function keymapDefs(entries: ReturnType<typeof useLabEntries>): KeymapDef[] {
  const defs: KeymapDef[] = [];
  for (const entry of entries.values()) {
    if (!entry.eligibility.keymap) continue;
    const open = entries.get(`${entry.id}.leader`)?.actions?.find((a) => a.id === keymapLeaderId(entry.id));
    const leader = open ? actionBindings(open).map((b) => b.spec) : [];
    if (leader.length === 0) continue;
    defs.push({ id: entry.id, label: entry.presentation?.label ?? entry.id, leader, bindings: entry.bindings ?? [] });
  }
  return defs;
}

/** The bindings each installed entry other than a keymap routes on the lab's dispatcher, by entry id. */
export function ambientBindings(entries: ReturnType<typeof useLabEntries>): AmbientBindings[] {
  return [...entries.values()]
    .filter((entry) => !entry.eligibility.keymap && (entry.bindings?.length ?? 0) > 0)
    .map((entry) => ({ id: entry.id, bindings: entry.bindings ?? [] }));
}

/** One installed entry's own bindings: {@link ambientBindings}'s result. */
export interface AmbientBindings {
  id: string;
  bindings: readonly GestureBinding[];
}

type Overrides = ReturnType<ActionsRegistry['bindingOverrides']>;

/**
 * Chips gathered per action id, in the order first added. Every binding becomes chips through {@link addSpec}: a key
 * press gives one keystroke chip per keycap a chip can draw (Delete and Backspace are two); anything else, a held key
 * included, gives words, one per keycap for a key.
 */
class RowChips {
  readonly keys = new Map<string, Set<string>>();
  readonly others = new Map<string, Set<string>>();
  private add(kind: 'keys' | 'others', id: string, chip: string): void {
    const into = this[kind];
    into.set(id, (into.get(id) ?? new Set()).add(chip));
  }
  /** `spec`'s chips on action `id`'s row, each after `path`: a keymap's (`Loupe ▸ L`), so it never reads as the plain key. */
  addSpec(id: string, spec: GestureSpec, path = ''): void {
    const shortcuts = spec.kind === 'key' ? keySpecShortcuts(spec) : [];
    for (const chip of shortcuts) {
      const text = formatShortcut(chip);
      if (text) this.add('keys', id, `${path}${text}`);
    }
    if (shortcuts.length > 0) return;
    for (const one of perKeycap(spec)) this.add('others', id, `${path}${describeBinding(one)}`);
  }
}

/** A row per action that has a binding: its own, an installed entry's, or a keymap's, sorted by group then label. */
export function keyRows(
  actions: readonly Action[],
  defs: readonly KeymapDef[],
  overrides?: Overrides,
  ambient: readonly AmbientBindings[] = [],
): KeyRow[] {
  const chips = new RowChips();
  for (const action of actions) for (const { spec } of actionBindings(action)) chips.addSpec(action.id, spec);
  for (const entry of ambient) {
    for (const b of overriddenBindings(entry.bindings, entry.id, overrides)) chips.addSpec(b.actionId, b.spec);
  }
  // Only the bindings that can run inside a keymap: a plain Escape closes it.
  for (const def of defs) {
    const path = `${def.label}${SHORTCUT_LEADER_SEPARATOR}`;
    for (const b of runnableBindings(def, overrides)) chips.addSpec(b.actionId, b.spec, path);
  }
  const rows: KeyRow[] = [];
  for (const action of actions) {
    const keys = chips.keys.get(action.id) ?? new Set<string>();
    const others = chips.others.get(action.id) ?? new Set<string>();
    if (keys.size + others.size === 0) continue;
    rows.push({ id: action.id, label: action.label, group: action.group ?? 'other', keys: [...keys], others: [...others] });
  }
  return rows.sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
}
