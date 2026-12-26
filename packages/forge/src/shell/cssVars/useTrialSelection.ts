import { type AxisDefs, isColorModePreference, type AxisChoice } from '@weasel-js/theme';
import { useResolvedColorMode } from '@weasel-js/theme/react';
import { useMemo } from 'react';
import type { StoryGlobals } from '../../protocol/messages';
import { selectionFor } from './saveScales';

/**
 * The axis values a trial renders under. A mode global naming a preference rather than one of the axis's values,
 * as `auto` does, follows the OS scheme, which is what the story's root is given. Any other value the axis does not
 * offer leaves the axis out, since which value it resolves to is not known. The same object while the values
 * are the same, however often `globals` is rebuilt.
 */
export function useTrialSelection(axes: AxisDefs, globals: StoryGlobals): AxisChoice {
  const { mode } = globals;
  const preference = isColorModePreference(mode);
  const osMode = useResolvedColorMode(preference ? mode : 'auto');
  const selection = selectionFor(axes, globals);
  const follows = preference && axes.mode !== undefined && Object.hasOwn(axes.mode.values, osMode);
  const chosen = follows ? { mode: osMode, ...selection } : selection;
  const key = JSON.stringify(chosen);
  return useMemo(() => JSON.parse(key) as AxisChoice, [key]);
}
