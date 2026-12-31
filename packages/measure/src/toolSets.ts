import { useMemo } from 'react';
import { type Tool } from '@weasel-js/core';
import { toolSet, type ToolSet } from '@weasel-js/routing';
import { useMeasureTool, type UseMeasureToolOptions } from './useMeasureTool';

/** The ids {@link useMeasureTools} keys its tools by. */
export type MeasureToolId = 'measure';

/** Every tool `@weasel-js/measure` ships: the measure tool. */
export const MEASURE_TOOLS: ToolSet<MeasureToolId> = toolSet('measure', ['measure'], { label: 'Measure' });

/**
 * Every tool in {@link MEASURE_TOOLS}, keyed by id, for `<SceneCanvas tools>` beside the
 * `createMeasurementsContribution` whose actions they bind. `options` go to `useMeasureTool`.
 */
export function useMeasureTools(options: UseMeasureToolOptions): Record<MeasureToolId, Tool> {
  const measure = useMeasureTool(options);
  return useMemo(() => ({ measure }), [measure]);
}
