import { ActionDisabledReason, TOOL_ACTIVATE_ID, defineAction, toolKeySpec, type Action, type ToolKeybinding } from '@weasel-js/routing';
import type { ActionParamsOf, BoundGesture } from '@weasel-js/routing';
import type {} from '../params/actionParamSchema';

type ToolActivateParams = ActionParamsOf<typeof TOOL_ACTIVATE_ID>;

export { TOOL_ACTIVATE_ID };

/** The keys that activate a tool, as its `keybinding` declares them. */
export type ToolActivateKeyOptions = ToolKeybinding;

/** Single entry pairing a tool id with the key spec that activates it. */
export interface ToolActivateBindingSpec {
  toolId: string;
  keyOpts: ToolActivateKeyOptions;
}

/** Build the per-tool `BoundGesture` list for the consolidated action's
 *  `defaultBinding`, one for each spec that names a key, whatever aliases it lists. Each entry carries `opts.params.toolId` so the
 *  invoker's `run` can pick out which tool to activate. */
export function buildToolActivateBindings(
  specs: readonly ToolActivateBindingSpec[],
): BoundGesture<ToolActivateParams>[] {
  const seen = new Set<string>();
  return specs.flatMap(({ toolId, keyOpts }) => {
    const spec = toolKeySpec(keyOpts);
    if (!spec) return [];
    const base = `${TOOL_ACTIVATE_ID}.${toolId}`;
    const keys = [spec.key].flat().join('.');
    let id = seen.has(base) ? `${base}.${keys}` : base;
    for (let n = 2; seen.has(id); n++) id = `${base}.${keys}.${n}`;
    seen.add(id);
    return [{ spec, opts: { id, params: { toolId } } }];
  });
}

/** Build the consolidated `tool.activate` action. `bindings` enumerates one
 *  `{ spec, opts: { params: { toolId } } }` per tool. Imperative callers reach
 *  the same effect via `registry.trigger('tool.activate', { toolId })`.
 *
 *  `isEligible` gates activation per tool, which the static per-action
 *  `Action.eligible` cannot. Omitted, every id is accepted. */
export function createToolActivateAction(
  bindings: BoundGesture<ToolActivateParams>[],
  isEligible?: (toolId: string) => boolean,
): Action {
  return defineAction<typeof TOOL_ACTIVATE_ID>({
    id: TOOL_ACTIVATE_ID,
    label: 'Activate tool',
    defaultBinding: bindings,
    scope: 'hotkey',
    // Grayed out in the palette ⇒ not reachable by shortcut either, and the
    // key goes on to whatever else binds it.
    enabled: (deps, _at, _carried, params) => {
      if (!deps?.activeTool) return ActionDisabledReason.NotApplicable;
      const toolId = params?.toolId;
      return typeof toolId !== 'string' || !isEligible || isEligible(toolId) ? true : ActionDisabledReason.NotApplicable;
    },
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const activeTool = deps.activeTool;
        const toolId = params?.toolId;
        // No tool to switch, or none named: nothing to do, so a trigger reports false.
        if (!activeTool || !toolId) return 'pass';
        activeTool.setActive(toolId);
        return undefined;
      },
    },
    requires: ['activeTool'],
  });
}
