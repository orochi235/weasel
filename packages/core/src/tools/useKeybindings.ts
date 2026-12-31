// src/tools/useKeybindings.ts
import { useEffect, useState } from 'react';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { eligibleForMode, type ReadonlyModeRegistry } from '@weasel-js/modes';
import {
  createToolActivateAction,
  buildToolActivateBindings,
  type ToolActivateBindingSpec,
} from 'interactions/actions/defaults/toolActivate';
import { createToolResetToDefaultAction } from 'interactions/actions/defaults/toolResetToDefault';
import type { ToolsApi } from './overlayBinding';
import { getOwn } from '@weasel-js/registry';
import type {} from '../interactions/actions/params/actionParamSchema';

/** Options for `useKeybindings`. */
export interface UseKeybindingsOptions {
  /** Wire the shortcuts. Default true; false skips all wiring, for touch apps or test isolation. */
  enabled?: boolean;
  /** Tool id Escape switches to. When omitted, defaults to whatever
   *  `tools.active` was when the hook was first enabled for the `tools` api it
   *  holds now: a replaced api brings its own default, and returning to an
   *  earlier one finds that one's again. Pass `null` to disable
   *  Escape-returns-to-default behavior. */
  defaultTool?: string | null;
  /**
   * The modes that gate keyboard tool activation: a key is refused when the
   * active mode does not allow every tag in the tool's
   * `eligibility.capabilities` — the predicate `ToolPalette` greys a button
   * out by, so the grey-out is a guarantee rather than a hint. `<SceneCanvas>`
   * passes its `modes` prop, whoever built the `ToolsApi`.
   *
   * Omit for consumers with no mode registry: every tool stays activatable.
   */
  modes?: ReadonlyModeRegistry;
}

/** Wire the single-key tool-activation shortcuts (V, P, T, …) and Escape to
 *  return to the default tool. Activation is gated on what the active mode
 *  allows, so a key cannot reach a tool the palette greys out. */
export function useKeybindings(
  tools: ToolsApi,
  options: UseKeybindingsOptions = {},
): void {
  const toolsRef = useLatest(tools);
  const optionsRef = useLatest(options);
  // Each api's active tool when the hook is first enabled for it: the Escape target when the consumer passes no
  // `defaultTool`. Keyed by `activeNow`, the one member `useTools` keeps for an api's life: the api object is rebuilt
  // whenever the active tool changes, and its registry can change too.
  const [initialActive] = useState(() => new WeakMap<ToolsApi['activeNow'], { id: string | null }>());
  const { enabled = true } = options;
  useEffect(() => {
    if (enabled && !initialActive.has(tools.activeNow)) initialActive.set(tools.activeNow, { id: tools.active });
    // `tools.active` is read only at the first enable for this api, which is what makes it the default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tools.activeNow, initialActive]);

  // Held-key engagement is not here: a tool declares `ToolDef.hotkey` and
  // assembly registers `tool.offhand` from the declaration.
  const registry = useActionsRegistry();

  // --- Tool-activate: register one parametric `tool.activate` action.
  // The single descriptor carries a `defaultBinding: BoundGesture[]` with one
  // entry per tool — each entry pairs a key spec with `opts.params.toolId`.
  // The invoker reads `params.toolId` and calls `setActive`. Imperative
  // callers (palette, toolbar) reach the same effect via
  // `registry.trigger('tool.activate', { toolId })`.
  //
  // Every key comes from a `ToolDef.keybinding` in the tools registry.
  useEffect(() => {
    if (!enabled || !registry) return;
    // No tools, no tool keys: nothing to activate and nothing to return to.
    if (Object.keys(toolsRef.current.registry).length === 0) return;

    // What the palette greys out by: both the tool keys and Escape ask it.
    const allowed = (toolId: string): boolean => {
      const modes = optionsRef.current.modes;
      if (!modes) return true;
      const tags = getOwn(toolsRef.current.registry, toolId)?.eligibility.capabilities;
      return eligibleForMode(modes.current(), tags ?? []);
    };

    const specs: ToolActivateBindingSpec[] = [];

    const allTools = toolsRef.current.registry;
    for (const toolId in allTools) {
      const binding = allTools[toolId].keybinding;
      if (binding) specs.push({ toolId, keyOpts: binding });
    }

    const unregisters: Array<() => void> = [];

    // Registered with no keys too: a toolbar still activates through `registry.trigger('tool.activate', …)`.
    unregisters.push(registry.register(createToolActivateAction(
      buildToolActivateBindings(specs),
      (toolId) => {
        // `setActive` refuses an id it does not hold; a trigger with one is refused too.
        if (!Object.hasOwn(toolsRef.current.registry, toolId)) return false;
        return allowed(toolId);
      },
    )));

    // Escape-returns-to-default. Registered here rather than in the deleted
    // document listener so it competes in the dispatcher's Escape ladder
    // instead of firing in parallel with it — see
    // `createToolResetToDefaultAction` for the ordering and the behavior
    // change that implies.
    unregisters.push(registry.register(createToolResetToDefaultAction(() => {
      const opt = optionsRef.current.defaultTool;
      if (opt === null) return null;
      const target = opt ?? initialActive.get(toolsRef.current.activeNow)?.id;
      if (!target) return null;
      const api = toolsRef.current;
      // `has` answers for ambient entries too, which `setActive` refuses.
      if (!Object.hasOwn(api.registry, target) || api.activeNow() === target || !allowed(target)) return null;
      return target;
    })));

    return () => { for (const u of unregisters) u(); };
    // `tools.registry`, not `tools`: the api changes as the keys this registers do, and keying on it re-registers forever.
  }, [registry, tools.registry, toolsRef, optionsRef, enabled, initialActive]);
}

