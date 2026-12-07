/**
 * The keys that activate each tool, as chrome shows them: read from the live
 * `tool.activate` bindings, so a rebound or unbound key reaches every palette.
 */
import { setOwn } from '@weasel-js/registry';
import type { Action } from '../interactions/actions/action';
import { bindingShortcuts, type ActionShortcut } from '../interactions/actions/actionShortcuts';
import { actionBindings } from '../interactions/actions/binding';
import type { BindingOptions } from '../interactions/actions/bindingOpts';
import type { GestureSpec } from '@weasel-js/gestures';
import type { AnyTool } from './types';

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

/** The keys each tool declares (`ToolDef.keybinding`), as a canvas binds them before any override. */
export function declaredToolShortcuts(tools: Readonly<Record<string, AnyTool>>): ToolShortcuts {
  const out: Record<string, readonly ActionShortcut[]> = {};
  for (const [id, tool] of Object.entries(tools)) {
    const b = tool.keybinding;
    if (!b) continue;
    // Each key once, as a canvas's bindings list it.
    const keys = [...new Set(typeof b.key === 'string' ? [b.key] : b.key)].filter((k) => k.length > 0);
    if (keys.length > 0) setOwn(out, id, keys.map((key) => ({ key, mod: b.mod === true, alt: b.alt === true, shift: b.shift === true })));
  }
  return out;
}
