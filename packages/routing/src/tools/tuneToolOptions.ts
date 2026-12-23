/**
 * Tuning a tool's actions from its options' values (`ToolDef.options`).
 */
import type { ActionsRegistry } from '../interactions/actions/registry';
import type { DepRegistry } from '../interactions/actions/depNode';
import { keepToolOptions, liveTool, toolOptionActionIds, toolOptionParams } from './toolOptions';
import { stepsWhile, toolOptionStepIds } from './toolOptionSteps';
import type { Tool } from './types';

/** Tune the actions each tool's options are params of with every option's
 *  value, from the `toolOptionValues` dep or its default, while that tool is
 *  the live one (the newest held on its key, else the active one), read on every invocation. The tuning lies under every other
 *  (`ActionTuning.under`), so a host's own tuning of a param still wins. A
 *  tool's bindings name none of its options. Several tools
 *  can bind one action (every shape tool binds `insert`), and only the active
 *  tool's options reach it. The options and the action's last-operation panel
 *  are one setting: a value the panel sets is written back to the dep, for the
 *  tool whose options the panel's run showed as it was held (`ActionTuning.bindKeep`), active or not. The panel shows the live tool's options beside the
 *  action's own params (`ActionTuning.form`), so a shape's fill and stroke can be changed after it is drawn.
 *  A tool's step actions are enabled while it is the live one.
 *  `routed`, when given, names the tool input routes to (`ToolsApi.routedNow`), so a held tool the active mode leaves
 *  out tunes nothing, as it routes nothing. Returns a release. */
export function tuneToolOptions(
  registry: Pick<ActionsRegistry, 'tune'>,
  deps: Pick<DepRegistry, 'get'> | null,
  tools: Iterable<Tool>,
  routed?: () => string | null,
): () => void {
  const releases: Array<() => void> = [];
  const all = [...tools];
  const ids = new Set(all.map((t) => t.id));
  const live = routed
    ? (): string | null => { const id = routed(); return id !== null && ids.has(id) ? id : null; }
    : (): string | null => liveTool(deps?.get('activeTool'), ids);
  for (const tool of all) {
    const options = tool.options;
    if (!options) continue;
    const active = () => live() === tool.id;
    for (const stepId of toolOptionStepIds(tool.id, options)) {
      releases.push(registry.tune(stepId, { under: true, enabled: stepsWhile(tool.id, live) }));
    }
    for (const actionId of toolOptionActionIds(options)) {
      releases.push(registry.tune(actionId, {
        under: true,
        params: () => (active() ? toolOptionParams(tool.id, options, deps?.get('toolOptionValues')) : {}),
        form: () => (active() ? options.prefs : null),
        // Bound as the panel takes a run, to the tool whose options that run showed and the values it read: a later
        // run, a tool switch, a host changing stores, or these tunings being made again cannot move where a change to
        // it lands.
        bindKeep: () => {
          const values = active() ? deps?.get('toolOptionValues') : undefined;
          return values ? (params) => keepToolOptions(tool.id, options, values, params) : null;
        },
      }));
    }
  }
  return () => { for (const r of releases) r(); };
}
