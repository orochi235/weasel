// src/tools/defineTool.ts
import type { Tool } from './types';
import type { ToolDef } from './routeTypes';
import { channelIdProblem } from '@weasel-js/gestures';
import type { CursorSpec } from '@weasel-js/cursor';
import type { KernelOverlay } from '../index';
import { toolOptionSteps } from './toolOptionSteps';
import { checkToolOptionOwner } from './toolOptions';
import { checkCapabilities } from '@weasel-js/modes';

/** Validate that `id` is usable as a tool / channel id in the route grammar, by the one rule a route's phase slot
 *  reads channels with (`channelIdProblem`), so a route can name exactly the tools that can register. */
function validateId(id: string): void {
  const problem = channelIdProblem(id);
  if (problem !== undefined) throw new Error(`weasel: tool id "${id}" ${problem}`);
}

/**
 * Build a `Tool` from a declarative `ToolDef`: validates the id and capability tags, applies the
 * `cursor` default, and keeps the authored form on `Tool.def` for reflection.
 */
export function defineTool<TOverlay = KernelOverlay>(
  def: ToolDef<TOverlay>,
): Tool<TOverlay> {
  validateId(def.id);
  if (def.capabilities) checkCapabilities(def.capabilities, `tool "${def.id}"`);
  if (def.options) checkToolOptionOwner(def.id);

  const resolveCursor = (): CursorSpec => {
    if (def.cursor == null) return '';
    return typeof def.cursor === 'function' ? def.cursor() : def.cursor;
  };

  const steps = def.options
    ? toolOptionSteps(def.id, def.presentation?.label ?? def.id, def.options)
    : { actions: [], bindings: [] };
  const actions = steps.actions.length > 0 ? [...(def.actions ?? []), ...steps.actions] : def.actions;
  const bindings = steps.bindings.length > 0 ? [...(def.bindings ?? []), ...steps.bindings] : def.bindings;

  return {
    id: def.id,
    eligibility: {
      focus: true,
      capabilities: def.capabilities,
      ...(def.hotkey ? { offhand: def.hotkey } : {}),
    },
    actions,
    ...(def.options ? { options: def.options } : {}),
    ...(def.hides ? { hides: def.hides } : {}),
    menus: def.menus,
    def,
    presentation: def.presentation,
    keybinding: def.keybinding,
    onActivate: def.onActivate,
    onDeactivate: def.onDeactivate,
    cursor: resolveCursor,
    bindings,
    overlay: def.overlay,
    overlayPosition: def.overlayPosition,
  };
}
