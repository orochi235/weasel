import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { SNAP_ROLE_MODS, type Tool } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import { icon } from './icons.gen';
import type { ToolKeybinding } from '@weasel-js/routing';
import type { Measurements } from './measurements';
import { measureCreateAction, measurePickAtAction } from './measureActions';
import { MEASURE_ACTION_IDS } from './actionIds';
import type {} from './actionParamSchema';

/** Options for `useMeasureTool`. */
export interface UseMeasureToolOptions {
  /** Where the measurements go and which one is picked — the same object the
   *  canvas's `createMeasurementsContribution` and a readout are given. */
  measurements: Measurements;
  /** The angle step, in radians, Shift holds a measurement to, drawn with
   *  this tool or its end dragged under any tool (`measurements.angleStep`).
   *  Default 15°. Read on every pointer move, so a change mid-drag applies at once. */
  angleStep?: number;
  /** Override the default keybinding (`{ key: 'M' }`). Pass `null` to omit. */
  keybinding?: ToolKeybinding | null;
}

/**
 * Measure tool. A drag adds a measurement from press to release in world
 * units — both ends through the `snap` dep, Shift holding the angle to
 * `angleStep` — as one undo step, and picks it. A click picks the
 * measurement under it. Escape (drop the pick) and Delete (remove the current
 * measurement) are bound here but run actions `createMeasurementsContribution`
 * registers, so without it they do nothing. The measurements are scene nodes
 * on an annotation layer, so they stay when the tool changes; editing them
 * under any tool, and the commands that transform by them, come from that
 * contribution too, which the canvas installs beside this tool.
 */
export function useMeasureTool(options: UseMeasureToolOptions): Tool {
  const { measurements: ms, keybinding } = options;
  const actions = useMemo(() => [measureCreateAction(ms), measurePickAtAction(ms)], [ms]);
  // Apart from the tool's memo: new hooks end the active tool and start it again, and `keybinding` is often inline.
  const focusHooks = useMemo(() => ({
    onActivate: () => ms.measuring.set(true),
    onDeactivate: () => {
      ms.measuring.set(false);
      ms.draft.set(null);
    },
  }), [ms]);
  const angleStep = useLatest(options.angleStep);
  // Shared, so an end dragged under any tool (`createMeasurementsContribution`'s edit) turns at the same step.
  const step = options.angleStep;
  useEffect(() => {
    ms.angleStep?.set(step);
    return () => ms.angleStep?.set(undefined);
  }, [ms, step]);

  return useMemo(() => defineTool({
    id: 'measure',
    capabilities: ['view.navigate'],
    hookName: 'useMeasureTool',
    cursor: 'crosshair',
    presentation: { label: 'Measure', icon: icon('core:measure'), group: 'view' },
    ...(keybinding === null ? {} : { keybinding: keybinding ?? { key: 'M' } }),
    actions,
    ...focusHooks,
    bindings: [
      { spec: { kind: 'click' }, actionId: MEASURE_ACTION_IDS.pickAt, opts: { id: 'measure.pick' } },
      {
        spec: { kind: 'drag', mods: SNAP_ROLE_MODS },
        actionId: MEASURE_ACTION_IDS.measure,
        opts: { id: 'measure.drag', params: () => (angleStep.current === undefined ? {} : { angleStep: angleStep.current }) },
      },
      { spec: { kind: 'key', key: 'Escape' }, actionId: MEASURE_ACTION_IDS.unpick, opts: { id: 'measure.unpick' } },
      { spec: { kind: 'key', key: 'Delete' }, actionId: MEASURE_ACTION_IDS.delete, opts: { id: 'measure.delete' } },
      { spec: { kind: 'key', key: 'Backspace' }, actionId: MEASURE_ACTION_IDS.delete, opts: { id: 'measure.backspace' } },
    ],
  }), [actions, focusHooks, keybinding, angleStep]);
}
