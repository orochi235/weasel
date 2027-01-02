/**
 * A settings form an action carries: what a surface draws in place of a bare
 * trigger for an action whose job is to change settings on the selection.
 */
import { nestPrefValues, type PrefGroup } from '@weasel-js/prefs-schema';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import type { Action } from './action';
import type { ActionDeps } from './invoker';
import { sameParams } from './bindingOpts';
import { warnThrew } from './actionEnabled';

/** What a settings form shows for the selection right now. */
export interface ActionSettingsState {
  /** The values, nested as the schema's groups nest. */
  values: Record<string, unknown>;
  /** The leaf paths where the selected items disagree. */
  mixed?: readonly string[];
}

/**
 * The settings form an action carries. A bar or a panel draws the action as a
 * button opening it, a menu as a submenu of its fields, and a palette as a
 * dialog; each change triggers the action with the params it makes.
 */
export interface ActionSettings {
  /** The form. Its `name` titles the popover, submenu or dialog. */
  schema: PrefGroup;
  /** The selection's current values, from the deps `enabled` is given. Under
   *  `enabled`'s contract: pure, fast, and it must not throw. */
  read(deps: ActionDeps): ActionSettingsState;
  /** The params one field's change triggers the action with, or `null` for
   *  none. Default: `value` at `path`, nested as the schema's groups nest (`stroke.width` gives
   *  `{ stroke: { width } }`), the shape `read` gives values in. */
  params?(path: string, value: unknown): Record<string, unknown> | null;
}

/** `action`'s settings as they stand under `deps`, or `null` for an action
 *  with no settings. A `read` that throws shows nothing rather than breaking
 *  the surface, with a dev warning once per action. */
export function readActionSettings(action: Action, deps: ActionDeps | undefined): ActionSettingsState | null {
  const settings = action.settings;
  if (!settings) return null;
  try {
    return settings.read(deps ?? {});
  } catch (e) {
    warnThrew('settings', action, e, 'no values');
    return { values: {} };
  }
}

/** The params a change of the field at `path` to `value` triggers the action with, laid over `base`, the params
 *  the entry already carries (a variant's): a plain object in the change merges into `base`'s at its key down to
 *  `value` itself, which replaces what the entry supplied whole. `null` when the change makes none. */
export function actionSettingsParams(
  settings: ActionSettings,
  path: string,
  value: unknown,
  base?: Readonly<Record<string, unknown>>,
): Record<string, unknown> | null {
  const made = settings.params ? settings.params(path, value) : nestPrefValues({ [path]: value });
  return made && base ? laidOver(base, made, value, path) : made;
}

/** `patch` over `base`, plain objects merged key by key, and anything else, `whole` too, replaced. */
function laidOver(
  base: Readonly<Record<string, unknown>>, patch: Readonly<Record<string, unknown>>, whole: unknown, path: string | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const under = getOwn(out, key);
    const below = path?.startsWith(key + '.') ? path.slice(key.length + 1) : undefined;
    const merge = key !== path && isPlainObject(under) && isPlainObject(value) && !sameParams(value, whole);
    setOwn(out, key, merge ? laidOver(under, value, whole, below) : value);
  }
  return out;
}
