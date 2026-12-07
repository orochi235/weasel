/**
 * Project an action's keyboard bindings into the shape a shortcut chip
 * renders from (`formatShortcut` / `formatShortcutParts` in `@weasel-js/ui`).
 */
import type { GestureSpec, ShortcutInput } from '@weasel-js/gestures';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { Action, ActionVariant } from './action';
import type { ActionItem } from './actionItems';
import { actionBindings } from './binding';
import { resolveParams, type BindingOptions } from './bindingOpts';
import { invokedParams } from './tuning';

/** One keyboard shortcut, flattened for display: the chip a menu row draws (`ShortcutInput` in
 *  `@weasel-js/gestures`). */
export type ActionShortcut = ShortcutInput;

/**
 * The chip form of a single gesture spec, or `undefined` when the spec has
 * none.
 *
 * - A spec's `key` may list spellings of one keycap (`['[', '{']` — the
 *   shifted bracket reports as `'{'`). The first is the shortcut's name.
 * - A modifier declared `'optional'` matches held or unheld, so it isn't
 *   part of what the user has to press.
 *
 * Non-keyboard specs (drag, wheel, click) have no chip form. Neither does a
 * *required* `ctrl` or `meta`, with `mod` or without: the display shape
 * carries only `mod`.
 */
export function keySpecShortcut(spec: GestureSpec): ActionShortcut | undefined {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return undefined;
  const key = Array.isArray(spec.key) ? spec.key[0] : spec.key;
  if (typeof key !== 'string' || key.length === 0) return undefined;
  const mods = 'mods' in spec ? spec.mods : undefined;
  // Beside `mod` too: the matcher reads each from its own field.
  if (mods?.ctrl === true || mods?.meta === true) return undefined;
  return {
    key,
    mod: mods?.mod === true,
    alt: mods?.alt === true,
    shift: mods?.shift === true,
  };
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
  const out: ActionShortcut[] = [];
  const seen = new Set<string>();
  for (const { spec, opts } of bindings) {
    if (kind && spec.kind !== kind) continue;
    const shortcut = keySpecShortcut(spec);
    if (!shortcut) continue;
    if (params && !paramsMatch(boundParams(action, opts), params)) continue;
    const token = `${[shortcut.key].flat().join(' ').toLowerCase()}|${shortcut.mod}|${shortcut.alt}|${shortcut.shift}`;
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(shortcut);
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
  if (typeof bound !== 'object' || bound === null) return false;
  return Object.entries(wanted).every(([k, v]) => {
    const has = getOwn(bound as Record<string, unknown>, k);
    return isPlainObject(v) && has !== v ? paramsMatch(has, v) : has === v;
  });
}
