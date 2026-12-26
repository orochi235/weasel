/**
 * What a hint, a menu or a binding list shows for a keymap: its rows, Escape
 * first, and each key's path through the leaders that reach it.
 */
import { detectPlatform, formatShortcut, keyLegendsFromMods, modKey, type GestureSpec, type ModifierKey, type Platform, type ShortcutInput } from '@weasel-js/gestures';
import type { Action } from '../interactions/actions/action';
import { actionBindings, type GestureBinding } from '../interactions/actions/binding';
import { bindingShortcuts, boundVariant, distinctShortcuts, keySpecKeycaps, keySpecShortcut } from '../interactions/actions/actionShortcuts';
import { NO_OVERRIDES, overriddenBindings, overrideActionBindings, withoutOwnerChannel, type ResolvedBindingOverrides } from '../interactions/actions/bindingOverrides';
import { keymapLeaderId, leaderBindings, type KeymapDef } from './createKeymapContribution';
import type { OpenKeymap } from './keymapStack';
import { withoutPlainEscape } from './reservedEscape';

/** One row of a keymap's hint: a key chip, or a pointer gesture in words, and what it does. */
export interface KeymapRow {
  shortcut?: ShortcutInput;
  gesture?: string;
  label: string;
}

/** An open keymap as a hint shows it: {@link describeKeymap}'s result. */
export interface KeymapDescription {
  id: string;
  label: string;
  /** Whether a held leader is keeping it open. */
  held: boolean;
  rows: readonly KeymapRow[];
}

/** A fresh row per hint: a caller may relabel the rows it is given. */
const escapeRow = (): KeymapRow => ({ shortcut: { key: 'Escape', mod: false, alt: false, shift: false }, label: 'Close' });

/** Every kind but a key's, whose word is its key; `undefined` for one nobody performs on purpose. */
const GESTURE_WORDS: Record<Exclude<GestureSpec['kind'], 'key' | 'keyHeld'>, string | undefined> = {
  click: 'click', doubleClick: 'double-click', drag: 'drag', longPress: 'long-press',
  contextMenu: 'right-click', wheel: 'scroll', pinch: 'pinch', pointerDown: 'press',
  multiTouch: 'touch', multiTouchTap: 'tap', drop: 'drop', carry: 'drag in', paste: 'paste', hover: undefined,
};

const FINGER_WORDS = ['one', 'two', 'three', 'four', 'five'];

const BUTTON_WORDS: Partial<Record<string, string>> = { middle: 'middle', secondary: 'right' };

/** The gesture's word with what tells it apart from the same kind bound elsewhere: `middle-drag`, `scroll up`,
 *  `two-finger tap`. */
function kindWord(spec: Exclude<GestureSpec, { kind: 'key' | 'keyHeld' }>): string | undefined {
  const word = GESTURE_WORDS[spec.kind];
  if (!word) return undefined;
  if (spec.kind === 'drag') {
    const button = spec.button && BUTTON_WORDS[spec.button];
    return button ? `${button}-${word}` : word;
  }
  if (spec.kind === 'multiTouch' || spec.kind === 'multiTouchTap') {
    return `${FINGER_WORDS[spec.fingers - 1] ?? spec.fingers}-finger ${word}`;
  }
  if ((spec.kind === 'wheel' || spec.kind === 'pinch') && spec.direction && spec.direction !== '*') return `${word} ${spec.direction}`;
  return word;
}

const MOD_ORDER: readonly ModifierKey[] = ['mod', 'ctrl', 'meta', 'alt', 'shift'];

/** `spec`'s held modifiers, named as `platform`'s keyboard prints them. `mod` is the platform's own key, as the matcher
 *  folds it, so that key asked for by its name too is named once. */
function modWords(spec: GestureSpec, platform: Platform): string[] {
  const mods = 'mods' in spec ? spec.mods : undefined;
  const folded = mods?.mod === true ? modKey(platform === 'macos') : null;
  const held = MOD_ORDER.filter((m) => mods?.[m] === true && m !== folded).map((name) => ({ name }));
  return keyLegendsFromMods(held, { platform, legend: 'text' }).map((k) => k.label);
}

/** A key a chip cannot draw, one bound with Ctrl or Meta as such, in words: `Ctrl-1`. */
function keyWords(spec: GestureSpec & { key: string | string[] }, platform: Platform): string | undefined {
  const key = [spec.key].flat()[0];
  if (!key) return undefined;
  return [...modWords(spec, platform), formatShortcut({ key }, { platform })].join('-');
}

/**
 * A gesture in words, modifiers first and named as `platform`'s keyboard prints them: `Cmd-click`, `Scroll up`,
 * `Ctrl-1`; undefined for a kind with no word, such as hover. A key a chip can draw is better shown as one.
 */
export function describeGesture(spec: GestureSpec, opts: DescribeKeymapOptions = {}): string | undefined {
  return gestureWords(spec, opts.platform ?? detectPlatform());
}

function gestureWords(spec: GestureSpec, platform: Platform): string | undefined {
  if (spec.kind === 'key') return keyWords(spec, platform);
  if (spec.kind === 'keyHeld') {
    const chip = keySpecShortcut(spec);
    const words = chip ? formatShortcut(chip, { platform }) : keyWords(spec, platform);
    return words ? `Hold ${words}` : undefined;
  }
  const word = kindWord(spec);
  if (!word) return undefined;
  const text = [...modWords(spec, platform), word].join('-');
  return text[0]!.toUpperCase() + text.slice(1);
}

/** Options for {@link describeKeymap}. */
export interface DescribeKeymapOptions {
  /** Whose keyboard names the modifiers of a pointer gesture. Defaults to the detected platform. */
  platform?: Platform;
}

/** `spec` once per keycap it names, by `key` or by `code` alone, so that each gets a row; a spec that is no key as it
 *  is. Each names its keycap alone, without the `code` that would name the others again. */
export function perKeycap(spec: GestureSpec): GestureSpec[] {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return [spec];
  const { code: _code, ...rest } = spec;
  return keySpecKeycaps(spec).map((key) => ({ ...rest, key }));
}

/**
 * The bindings that can run in `keymap` under `overrides`: its own, overridden, less the plain Escape an override may
 * name, which closes a keymap and never runs one. Every list of a keymap's keys reads these.
 */
export const runnableBindings = (
  keymap: Pick<KeymapDef, 'id' | 'bindings'>,
  overrides: ResolvedBindingOverrides = NO_OVERRIDES,
): GestureBinding[] =>
  overriddenBindings(keymap.bindings, keymap.id, overrides).flatMap((b) => {
    const spec = withoutPlainEscape(b.spec);
    return spec ? [{ ...b, spec }] : [];
  });

/** The rows a hint lists for an open keymap, under the overrides in force. */
export function describeKeymap(
  level: OpenKeymap,
  actions: readonly Action[],
  overrides: ResolvedBindingOverrides = NO_OVERRIDES,
  opts: DescribeKeymapOptions = {},
): KeymapDescription {
  const platform = opts.platform ?? detectPlatform();
  const byId = new Map(actions.map((a) => [a.id, a]));
  // A binding that picks a variant by its params is listed by the variant's label: Flip Horizontal.
  const labelOf = (b: GestureBinding): string => {
    const action = byId.get(b.actionId);
    if (!action) return b.actionId;
    return boundVariant(action, b.opts)?.label ?? action.label;
  };
  const rows: KeymapRow[] = [escapeRow()];
  for (const b of runnableBindings(level, overrides)) {
    const label = labelOf(b);
    for (const spec of perKeycap(b.spec)) {
      const shortcut = spec.kind === 'key' ? keySpecShortcut(spec) : undefined;
      const gesture = shortcut ? undefined : gestureWords(spec, platform);
      if (shortcut) rows.push({ shortcut, label });
      else if (gesture) rows.push({ gesture, label });
    }
  }
  return { id: level.id, label: level.label, held: level.heldBy !== undefined, rows };
}

type LeaderStep = NonNullable<ShortcutInput['leader']>[number];

/** The way into `def` under `overrides`: its label, with the first leader the action registers that a chip can draw. */
function leaderStepOf(def: KeymapDef, overrides: ResolvedBindingOverrides): LeaderStep {
  const open: Action = { id: keymapLeaderId(def.id), label: def.label, defaultBinding: leaderBindings(def) };
  const shortcut = actionBindings(withoutOwnerChannel(overrideActionBindings(open, overrides)))
    .map((b) => keySpecShortcut(b.spec))
    .find((c) => c !== undefined);
  return { label: def.label, ...(shortcut ? { shortcut } : {}) };
}

/**
 * Every key in `def` as a menu chip, by action id, each carrying the path
 * through its keymap (`Loupe ▸ 2`), under `overrides`. The path's step has a
 * `shortcut` only when a chip can draw a leader: one unbound, or bound to a
 * pointer gesture, leaves the label alone. An action's entry holds the keys of
 * all its variants; {@link keymapActionShortcuts} gives one variant's.
 */
export function keymapShortcuts(
  def: KeymapDef,
  overrides: ResolvedBindingOverrides = NO_OVERRIDES,
): ReadonlyMap<string, readonly ShortcutInput[]> {
  const leader = [leaderStepOf(def, overrides)];
  const specs = new Map<string, GestureSpec[]>();
  for (const b of runnableBindings(def, overrides)) {
    if (b.spec.kind === 'key') specs.set(b.actionId, [...(specs.get(b.actionId) ?? []), b.spec]);
  }
  const out = new Map<string, ShortcutInput[]>();
  for (const [id, keys] of specs) {
    // Drawn once each, as `keymapActionShortcuts` draws them.
    const chips = distinctShortcuts(keys).map((chip) => ({ ...chip, leader }));
    if (chips.length > 0) out.set(id, chips);
  }
  return out;
}

/**
 * The keys in `def` that run `action`, as {@link keymapShortcuts} draws them.
 * With `params` (an `ActionItem`'s), only the keys whose binding runs it with
 * those values, as `actionShortcuts` reads them, so each variant gets its own.
 */
export function keymapActionShortcuts(
  def: KeymapDef,
  action: Action,
  params?: Readonly<Record<string, unknown>>,
  overrides: ResolvedBindingOverrides = NO_OVERRIDES,
): readonly ShortcutInput[] {
  const leader = [leaderStepOf(def, overrides)];
  const bindings = runnableBindings(def, overrides).filter((b) => b.actionId === action.id);
  return bindingShortcuts(action, bindings, params, 'key').map((chip) => ({ ...chip, leader }));
}
