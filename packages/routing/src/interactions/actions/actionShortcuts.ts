/**
 * Project an action's keyboard bindings into the shape a shortcut chip
 * renders from (`formatShortcut` / `formatShortcutParts` in `@weasel-js/gestures`).
 */
import { foldKey, isLayoutKey, matchKey, usKeycapOf, usKeyNameOf, type GestureSpec, type ShortcutInput } from '@weasel-js/gestures';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { Action, ActionVariant } from './action';
import type { ActionItem } from './actionItems';
import { actionBindings } from './binding';
import { resolveParams, sameParams, type BindingOptions } from './bindingOpts';
import { invokedParams } from './tuning';

/** One keyboard shortcut, flattened for display: the chip a menu row draws (`ShortcutInput` in
 *  `@weasel-js/gestures`). */
export type ActionShortcut = ShortcutInput;

/**
 * The chip form of a single gesture spec, or `undefined` when the spec has
 * none.
 *
 * - A spec's `key` may list spellings of one keycap (`['[', '{']` — the
 *   shifted bracket reports as `'{'`). The first is the shortcut's name;
 *   {@link keySpecShortcuts} gives one per keycap a list names.
 * - A modifier declared `'optional'` matches held or unheld, so it isn't
 *   part of what the user has to press.
 *
 * Non-keyboard specs (drag, wheel, click) have no chip form. Neither does a
 * *required* `ctrl` or `meta`, with `mod` or without: the display shape
 * carries only `mod`.
 */
export function keySpecShortcut(spec: GestureSpec): ActionShortcut | undefined {
  return keySpecShortcuts(spec)[0];
}

const NON_ASCII = /^[^\x00-\x7f]$/u;

/** The chip forms of a gesture spec, one per keycap that fires it, as {@link keySpecKeycaps} names them. A required
 *  `ctrl` or `meta` leaves none. */
export function keySpecShortcuts(spec: GestureSpec): readonly ActionShortcut[] {
  return shortcutChips(spec).map(({ shortcut }) => shortcut);
}

type KeySpec = GestureSpec & { kind: 'key' | 'keyHeld' };
type Keycap = { key: string; identity: string };

function shortcutChips(spec: GestureSpec): { shortcut: ActionShortcut; identity: string }[] {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return [];
  const mods = 'mods' in spec ? spec.mods : undefined;
  // Beside `mod` too: the matcher reads each from its own field.
  if (mods?.ctrl === true || mods?.meta === true) return [];
  return keycaps(spec).map(({ key, identity }) => ({
    identity, shortcut: { key, mod: mods?.mod === true, alt: mods?.alt === true, shift: mods?.shift === true },
  }));
}

/** The distinct keycaps a key spec names, each once and by its first spelling. A physical numpad key
 *  is named separately when no listed logical key already matches it. */
export function keySpecKeycaps(spec: KeySpec): string[] {
  return keycaps(spec).map(({ key }) => key);
}

const logicalKeycap = (key: string): string => foldKey(usKeycapOf(key));

function keycaps(spec: KeySpec): Keycap[] {
  const alt = 'mods' in spec && Boolean(spec.mods?.alt);
  const caps = new Map<string, Keycap>();
  const add = (key: string, identity: string): void => {
    if (key && !caps.has(identity)) caps.set(identity, { key, identity });
  };
  let ascii = false;
  let placed = false;
  for (const key of [spec.key].flat()) {
    const nonAscii = NON_ASCII.test(key);
    // An Alt spelling of an earlier ASCII key names the same keycap.
    if (alt && ascii && nonAscii) continue;
    add(key, logicalKeycap(key));
    ascii ||= /^[\x00-\x7f]$/.test(key);
    placed ||= nonAscii;
  }
  for (const code of [spec.code ?? []].flat()) {
    if (placed && isLayoutKey(code)) continue;
    const key = usKeyNameOf(code);
    const identity = logicalKeycap(key);
    if (code.startsWith('Numpad')) {
      if (!matchKey(key, spec.key)) add(`Numpad ${code.slice('Numpad'.length)}`, `code:${code}`);
    } else {
      add(key, identity);
    }
  }
  return [...caps.values()];
}

/**
 * Every keyboard shortcut an action answers to, in declaration order.
 * Specs `keySpecShortcut` has no chip for are skipped, and bindings it leaves
 * identical are emitted once; an action bound only to those returns empty.
 *
 * With `params` — an `ActionItem`'s — only the bindings that pass those same
 * values count, so each variant of `flip` gets its own key. A binding passes
 * what the action runs with from it, a tuning's params included.
 *
 * With `kind`, only the bindings of that kind count: `'key'` for a key that
 * runs the action when pressed, `'keyHeld'` for one held down to keep it on.
 */
export function actionShortcuts(
  action: Action,
  params?: Readonly<Record<string, unknown>>,
  kind?: 'key' | 'keyHeld',
): readonly ActionShortcut[] {
  return bindingShortcuts(action, actionBindings(action), params, kind);
}

/** {@link actionShortcuts} read from `bindings` of `action`, such as its own and those a tool declares for it. */
export function bindingShortcuts(
  action: Action,
  bindings: Iterable<{ spec: GestureSpec; opts?: BindingOptions<object> }>,
  params?: Readonly<Record<string, unknown>>,
  kind?: 'key' | 'keyHeld',
): readonly ActionShortcut[] {
  const variants = action.variants;
  const variant = params && (variants?.find((v) => v.params === params)
    ?? variants?.find((v) => sameParams(v.params, params)));
  const specs: GestureSpec[] = [];
  for (const { spec, opts } of bindings) {
    if (kind && spec.kind !== kind) continue;
    // Its params are asked only of a binding with a chip to show: a pointer binding's may need a pointer.
    if (keySpecShortcuts(spec).length === 0) continue;
    if (variant) {
      if (boundVariant(action, opts) !== variant) continue;
    } else if (params && !paramsMatch(boundParams(action, opts), params)) continue;
    specs.push(spec);
  }
  return distinctShortcuts(specs);
}

/** The chips of `specs` in order, each drawn once: two bindings of one key, in different phases or with different
 *  params, are one chip. */
export function distinctShortcuts(specs: Iterable<GestureSpec>): ActionShortcut[] {
  const out: ActionShortcut[] = [];
  const seen = new Set<string>();
  for (const spec of specs) {
    for (const { shortcut, identity } of shortcutChips(spec)) {
      const token = `${identity}|${shortcut.mod}|${shortcut.alt}|${shortcut.shift}`;
      if (seen.has(token)) continue;
      seen.add(token);
      out.push(shortcut);
    }
  }
  return out;
}

/**
 * The shortcut an entry shows: its own `shortcut` text (the variant's, else the
 * action's) when it declares one, else every binding {@link actionShortcuts}
 * finds for its params.
 */
export function actionItemShortcuts(item: ActionItem): string | readonly ActionShortcut[] {
  return item.shortcut ?? actionShortcuts(item.action, item.params);
}

/** The params `action` runs with from a binding's `opts`: its own `params` under every tuning's. */
export function boundParams(action: Action, opts?: BindingOptions<object>): Record<string, unknown> {
  return invokedParams(action, resolveParams(opts?.params) as Record<string, unknown> | undefined);
}

/** The variant of `action` a binding's `opts` pick, by the params it runs with. */
export function boundVariant(action: Action, opts?: BindingOptions<object>): ActionVariant | undefined {
  if (!action.variants) return undefined;
  const params = boundParams(action, opts);
  return action.variants.find((v) => paramsMatch(params, v.params));
}

/** Whether `bound` (a binding's `opts.params`) carries every value in `wanted`, a group (a plain object) by its
 *  leaves, as tunings lay params over each other. */
export function paramsMatch(bound: unknown, wanted: Readonly<Record<string, unknown>>): boolean {
  return carriesParams(bound, wanted);
}

function carriesParams(
  bound: unknown,
  wanted: Readonly<Record<string, unknown>>,
  open?: Map<object, Set<object>>,
): boolean {
  if (bound === wanted) return true;
  if (typeof bound !== 'object' || bound === null) return false;
  const pending = open?.get(bound);
  if (pending?.has(wanted)) return true;
  if (pending) pending.add(wanted);
  else open?.set(bound, new Set([wanted]));
  return Object.entries(wanted).every(([k, v]) => {
    const has = getOwn(bound as Record<string, unknown>, k);
    if (!isPlainObject(v) || has === v) return sameParams(has, v);
    open ??= new Map([[bound, new Set([wanted])]]);
    return carriesParams(has, v, open);
  });
}
