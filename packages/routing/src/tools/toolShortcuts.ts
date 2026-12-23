/**
 * The keys that activate each tool, as chrome shows them: read from the live
 * `tool.activate` bindings, so a rebound or unbound key reaches every palette.
 */
import { setOwn } from '@weasel-js/registry';
import type { Action } from '../interactions/actions/action';
import { BETWEEN_GESTURES } from '../interactions/actions/betweenGestures';
import { bindingShortcuts, keySpecShortcuts, type ActionShortcut } from '../interactions/actions/actionShortcuts';
import { actionBindings } from '../interactions/actions/binding';
import type { BindingOptions } from '../interactions/actions/bindingOpts';
import type { GestureSpec } from '@weasel-js/gestures';
import type { AnyTool, ToolKeybinding } from './types';

/** Id of the one action every tool key binds: each binding passes `params.toolId`. */
export const TOOL_ACTIVATE_ID = 'tool.activate';

/** Each tool's activation keys by tool id, first the one a chip shows. A tool with no key is absent. */
export type ToolShortcuts = Readonly<Record<string, readonly ActionShortcut[]>>;

const NONE: ToolShortcuts = Object.freeze({});

/** The keys `actions`' `tool.activate` binds to each of `toolIds`, each binding under its override and tuning, then
 *  those of `extra`, more bindings of `tool.activate` such as the ones tools declare for it. */
export function toolShortcutsOf(
  actions: readonly Action[],
  toolIds: Iterable<string>,
  extra: readonly { spec: GestureSpec; opts?: BindingOptions<object> }[] = [],
): ToolShortcuts {
  const activate = actions.find((a) => a.id === TOOL_ACTIVATE_ID);
  if (!activate) return NONE;
  const bindings = [...actionBindings(activate), ...extra];
  const out: Record<string, readonly ActionShortcut[]> = {};
  for (const toolId of toolIds) {
    const keys = bindingShortcuts(activate, bindings, { toolId });
    if (keys.length > 0) setOwn(out, toolId, keys);
  }
  return out;
}

/** The key spec a canvas binds `tool.activate` to for a tool's `keybinding`, every key it lists in one, or `null` for
 *  one that names no key. */
export function toolKeySpec({ key, mod, alt, shift }: ToolKeybinding): Extract<GestureSpec, { kind: 'key' }> | null {
  const keys = [key].flat().filter((k) => k.length > 0);
  if (keys.length === 0) return null;
  // Modifiers belong under `mods`, not at the top level of the spec: the matcher treats an absent modifier as "must NOT
  // be held".
  const mods = {
    ...(mod === undefined ? {} : { mod }), ...(alt === undefined ? {} : { alt }), ...(shift === undefined ? {} : { shift }),
  };
  return {
    kind: 'key',
    key: keys.length === 1 ? keys[0]! : keys,
    ...(Object.keys(mods).length > 0 ? { mods } : {}),
    phase: BETWEEN_GESTURES,
  };
}

/** The keys each tool declares (`ToolDef.keybinding`), as a canvas binds them before any override. */
export function declaredToolShortcuts(tools: Readonly<Record<string, AnyTool>>): ToolShortcuts {
  const out: Record<string, readonly ActionShortcut[]> = {};
  for (const [id, tool] of Object.entries(tools)) {
    const spec = tool.keybinding && toolKeySpec(tool.keybinding);
    const keys = spec ? keySpecShortcuts(spec) : [];
    if (keys.length > 0) setOwn(out, id, keys);
  }
  return out;
}
