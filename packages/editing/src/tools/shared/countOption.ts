import type { CountStepParams } from '@weasel-js/core';
import { createWheelSteps, stepToolOption, type ToolOptionsSpec, type ToolOptionValues } from '@weasel-js/routing';

/**
 * A count option's stepper, for one tool: steps `toolId`'s count option `option`, a leaf's dotted path in a group,
 * as `params` say, and returns whether it moved anything. A key binding's `delta` is one step. A wheel's `deltaY`
 * is counted as travel by `createWheelSteps`: one notch of a mouse wheel steps once, a trackpad's stream of small
 * turns once per `WHEEL_STEP_PX`, and up (deltaY > 0 under natural scrolling) adds. Held to the leaf's bounds.
 * Bursts are kept per canvas, by the tool option values each hands it.
 */
export function createCountStepper(toolId: string, options: ToolOptionsSpec, option: string) {
  const wheelSteps = createWheelSteps<ToolOptionValues>();
  return (values: ToolOptionValues | undefined, params: Readonly<Partial<CountStepParams>> | undefined): boolean => {
    if (!values) return false;
    const steps = params?.delta ?? (params?.deltaY ? wheelSteps(values, params.deltaY, undefined, params.deltaMode) : 0);
    if (steps === 0) return false;
    const dir = steps > 0 ? 1 : -1;
    let moved = false;
    for (let i = 0; i < Math.abs(steps); i++) {
      if (!stepToolOption(toolId, options, values, { option, plus: 1 }, dir)) break;
      moved = true;
    }
    return moved;
  };
}

/** The ids of a count option's step bindings. */
export interface CountStepBindingIds {
  wheel: string;
  more: string;
  fewer: string;
}

/**
 * Every binding that steps a count option mid-drag: the wheel, and ArrowUp/ArrowDown. Each admits Alt, which flips
 * the drag to center mode and stays held through it; a spec with no `mods` matches only an unmodified input, so a
 * binding added here can't miss it. The wheel is gated to `engaged`, so a wheel while the tool is idle falls through
 * to the viewport. As active-scope bindings the keys outrank the ambient `nudge.*` on the same press.
 */
export function countStepBindings<const A extends 'polygon.adjustSides' | 'star.adjustPoints'>(actionId: A, ids: CountStepBindingIds) {
  const mods = { alt: 'optional' as const };
  return [
    { spec: { kind: 'wheel' as const, phase: 'engaged' as const, mods }, actionId, opts: { id: ids.wheel } },
    { spec: { kind: 'key' as const, key: 'ArrowUp', mods }, actionId, opts: { id: ids.more, params: { delta: 1 } } },
    { spec: { kind: 'key' as const, key: 'ArrowDown', mods }, actionId, opts: { id: ids.fewer, params: { delta: -1 } } },
  ];
}
