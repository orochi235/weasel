import {
  type Action,
  type ActionsRegistry,
  actionBindings,
  type GestureBinding,
  type GestureSpec,
  keymapLeaderId,
  type KeymapDef,
  keymapShortcuts,
  keySpecShortcut,
} from '@weasel-js/core';
import type { useLabEntries } from '@weasel-js/labkit';
import { formatShortcut, SHORTCUT_LEADER_SEPARATOR } from '@weasel-js/gestures';
import { describeGesture, overriddenBindings } from '@weasel-js/routing';

/** What a binding's chip says: the keys for a keystroke, words for any other gesture, its modifiers and direction
 *  among them (`Shift-click`, `Scroll up`). A key needing Ctrl or Meta as such has no chip and reads "Key". */
export function describeBinding(spec: GestureSpec): string {
  const chip = keySpecShortcut(spec);
  if (chip) return spec.kind === 'keyHeld' ? `Hold ${formatShortcut(chip)}` : (formatShortcut(chip) ?? '');
  const words = spec.kind === 'key' || spec.kind === 'keyHeld' ? undefined : describeGesture(spec);
  return words ?? spec.kind[0]!.toUpperCase() + spec.kind.slice(1);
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

/** Each action's chips from every keymap, as `keys` and `others` of its row. A keymap's chips carry the path through
 *  it (`Loupe ▸ L`), its leader bound to a key or not, so they never read as the plain key. */
function keymapChips(defs: readonly KeymapDef[], overrides: Overrides | undefined, chips: RowChips): void {
  for (const def of defs) {
    const path = `${def.label}${SHORTCUT_LEADER_SEPARATOR}`;
    for (const [id, shortcuts] of keymapShortcuts(def, overrides)) {
      for (const chip of shortcuts) {
        const text = formatShortcut(chip);
        if (text) chips.add('keys', id, chip.leader ? text : `${path}${text}`);
      }
    }
    // What a chip cannot draw: a pointer gesture, a held key, a key needing Ctrl or Meta.
    for (const b of overriddenBindings(def.bindings, def.id, overrides)) {
      if (b.spec.kind !== 'key' || !keySpecShortcut(b.spec)) chips.add('others', b.actionId, `${path}${describeBinding(b.spec)}`);
    }
  }
}

/** Chips gathered per action id, in the order first added. */
class RowChips {
  readonly keys = new Map<string, Set<string>>();
  readonly others = new Map<string, Set<string>>();
  add(kind: 'keys' | 'others', id: string, chip: string): void {
    const into = this[kind];
    into.set(id, (into.get(id) ?? new Set()).add(chip));
  }
  addSpec(id: string, spec: GestureSpec): void {
    this.add(keySpecShortcut(spec) ? 'keys' : 'others', id, describeBinding(spec));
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
  keymapChips(defs, overrides, chips);
  const rows: KeyRow[] = [];
  for (const action of actions) {
    const keys = chips.keys.get(action.id) ?? new Set<string>();
    const others = chips.others.get(action.id) ?? new Set<string>();
    if (keys.size + others.size === 0) continue;
    rows.push({ id: action.id, label: action.label, group: action.group ?? 'other', keys: [...keys], others: [...others] });
  }
  return rows.sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
}
