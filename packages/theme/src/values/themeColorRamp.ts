import type { ColorRamp } from '@weasel-js/paint';
import { colorAt, rampSteps, type ColorContext } from './colorList.ts';
import { defaultContext } from './colorListItems.ts';

/**
 * The theme ramp `name` as a ramp of colors to sample or draw: its steps in order, evenly spaced and blended in OKLCH.
 * The colors are those of the mode `ctx` is resolved for, so build it again when that changes. Throws for a ramp the
 * theme lacks.
 */
export function themeColorRamp(name: string, ctx: ColorContext = defaultContext()): ColorRamp {
  return { stops: rampSteps(ctx.theme, name).map((_, i) => colorAt({ ramp: name }, i, ctx)), interpolate: 'oklch' };
}
