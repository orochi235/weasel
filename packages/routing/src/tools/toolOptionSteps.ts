/**
 * The step actions of a tool's size and strength options: `[` `]` move the
 * size and `Shift+[` `Shift+]` the strength while the tool is live (held on its key, or active), and a
 * Shift+wheel moves the size.
 */
import { finiteOr } from '@weasel-js/registry';
import { entryAt } from './optionPaths';
import { createWheelSteps } from './wheelSteps';
import type { KeySpec } from '@weasel-js/gestures';
import { ActionDisabledReason, type Action } from '../interactions/actions/action';
import type { ActionDeps, ImmediateInvoker } from '../interactions/actions/invoker';
import type { GestureBinding } from '../interactions/actions/binding';
import {
  boundedLeafFor, liveTool, setToolOption, steppedOption, toolOptionNumberLeaf, toolOptionParams,
  type ToolOptionsSpec, type ToolOptionStep, type ToolOptionValues,
} from './toolOptions';

/** The `group` of the actions that step a tool's options, for an `<ActionBar group>` or a menu. */
export const TOOL_GROUP = 'tool';

/** The keys each step action is bound to while its tool is active. */
type StepName = 'grow' | 'shrink' | 'raise' | 'lower';
const STEP_KEYS: Record<StepName, KeySpec> = {
  grow: { kind: 'key', key: ']', code: 'BracketRight' },
  shrink: { kind: 'key', key: '[', code: 'BracketLeft' },
  raise: { kind: 'key', key: [']', '}'], code: 'BracketRight', mods: { shift: true } },
  lower: { kind: 'key', key: ['[', '{'], code: 'BracketLeft', mods: { shift: true } },
};

interface StepSpec { name: StepName; which: 'size' | 'strength'; dir: 1 | -1; label: (tool: string, option: string) => string }

const STEPS: readonly StepSpec[] = [
  { name: 'grow', which: 'size', dir: 1, label: (t) => `Grow ${t}` },
  { name: 'shrink', which: 'size', dir: -1, label: (t) => `Shrink ${t}` },
  { name: 'raise', which: 'strength', dir: 1, label: (t, o) => `Raise ${t} ${o}` },
  { name: 'lower', which: 'strength', dir: -1, label: (t, o) => `Lower ${t} ${o}` },
];

/** Move `toolId`'s number option `step` names one step up (`dir` 1) or down (-1) in `values`, inside the bounds it
 *  reads from its sibling options. Returns whether it moved: a step its bounds stop writes nothing, so a shared
 *  value it reads clamped stays as another tool set it. */
export function stepToolOption(
  toolId: string, options: ToolOptionsSpec, values: ToolOptionValues, step: ToolOptionStep, dir: 1 | -1,
): boolean {
  const leaf = toolOptionNumberLeaf(options, step.option);
  if (!leaf) return false;
  const params = toolOptionParams(toolId, options, values);
  const held = entryAt(params, step.option)?.value;
  const current = typeof held === 'number' ? held : leaf.default ?? 0;
  const next = steppedOption(boundedLeafFor(leaf, params), current, step, dir);
  if (Object.is(next, current)) return false;
  setToolOption(toolId, options, values, step.option, next);
  return true;
}

/** A step action's `enabled`: whether `toolId` is the tool `live` names, and there are options to step. A canvas asks
 *  its tuning's own (`tuneToolOptions`), as a hotkey stack it shares with another cannot say which tool is live here. */
export const stepsWhile = (toolId: string, live: (deps?: ActionDeps) => string | null) => (deps?: ActionDeps) =>
  live(deps) === toolId && deps?.toolOptionValues ? true : ActionDisabledReason.NotApplicable;

const enabledFor = (toolId: string) => stepsWhile(toolId, (deps) => liveTool(deps?.activeTool));

function stepAction(toolId: string, toolLabel: string, options: ToolOptionsSpec, spec: StepSpec): Action | null {
  const step = options[spec.which];
  const leaf = step ? toolOptionNumberLeaf(options, step.option) : undefined;
  if (!step || !leaf) return null;
  return {
    id: `${toolId}.${spec.name}`,
    label: spec.label(toolLabel, leaf.name.toLowerCase()),
    group: TOOL_GROUP,
    requires: ['activeTool', 'toolOptionValues'],
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        if (deps.toolOptionValues) stepToolOption(toolId, options, deps.toolOptionValues, step, spec.dir);
      },
    } satisfies ImmediateInvoker,
    enabled: enabledFor(toolId),
  };
}

export {
  WHEEL_STEP_PX as WHEEL_SIZE_STEP_PX, WHEEL_MAX_STEPS as WHEEL_SIZE_MAX_STEPS, WHEEL_BURST_MS as WHEEL_SIZE_BURST_MS,
} from './wheelSteps';

/**
 * The size, stepped by the wheel ({@link createWheelSteps}): up grows it, down shrinks it. Reads `deltaX` when
 * `deltaY` is 0, because macOS turns a Shift+wheel into a horizontal one.
 */
function wheelSizeAction(toolId: string, toolLabel: string, options: ToolOptionsSpec): Action | null {
  const step = options.size;
  if (!step || !toolOptionNumberLeaf(options, step.option)) return null;
  // Keyed by the option values a canvas hands in, so two canvases sharing this tool keep separate bursts.
  const wheelSteps = createWheelSteps<ToolOptionValues>();
  return {
    id: `${toolId}.wheelSize`,
    label: `Resize ${toolLabel} with the wheel`,
    group: TOOL_GROUP,
    requires: ['activeTool', 'toolOptionValues'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const values = deps.toolOptionValues;
        const dy = finiteOr(params?.deltaY, 0);
        const d = dy !== 0 ? dy : finiteOr(params?.deltaX, 0);
        if (!values) return;
        const steps = wheelSteps(values, d, undefined, finiteOr(params?.deltaMode, 0));
        const dir: 1 | -1 = steps > 0 ? -1 : 1;
        for (let i = Math.abs(steps); i > 0; i--) stepToolOption(toolId, options, values, step, dir);
      },
    } satisfies ImmediateInvoker,
    enabled: enabledFor(toolId),
  };
}

/** The ids of the actions {@link toolOptionSteps} makes for `toolId`. */
export function toolOptionStepIds(toolId: string, options: ToolOptionsSpec): string[] {
  const has = (which: 'size' | 'strength') => {
    const step = options[which];
    return !!step && !!toolOptionNumberLeaf(options, step.option);
  };
  const ids = STEPS.filter((s) => has(s.which)).map((s) => `${toolId}.${s.name}`);
  return has('size') ? [...ids, `${toolId}.wheelSize`] : ids;
}

/** The step actions for `toolId`'s size and strength options, and the key and
 *  wheel bindings that reach them. Each binding yields, as its action declines unless its tool is live. */
export function toolOptionSteps(
  toolId: string, toolLabel: string, options: ToolOptionsSpec,
): { actions: Action[]; bindings: GestureBinding[] } {
  const actions: Action[] = [];
  const bindings: GestureBinding[] = [];
  for (const spec of STEPS) {
    const action = stepAction(toolId, toolLabel, options, spec);
    if (!action) continue;
    actions.push(action);
    bindings.push({ spec: STEP_KEYS[spec.name], actionId: action.id, opts: { id: `${action.id}.key`, yields: true } });
  }
  const wheel = wheelSizeAction(toolId, toolLabel, options);
  if (wheel) {
    actions.push(wheel);
    bindings.push({ spec: { kind: 'wheel', mods: { shift: true } }, actionId: wheel.id, opts: { id: `${wheel.id}.shiftWheel`, yields: true } });
  }
  return { actions, bindings };
}
