import type { LabDensity } from '@weasel-js/labkit';
import type { Theme } from '@weasel-js/theme';
import { useMemo } from 'react';
import type { LabLook, ShellConfig } from '../config';
import type { StoryGlobals } from '../protocol/messages';

/** The parts of a shell config the workshop's own chrome takes its look from. */
export type LookConfig = {
  labTheme?: ShellConfig['labTheme'] | undefined;
  useLabTheme?: ShellConfig['useLabTheme'] | undefined;
};

const LAB_DENSITY: LabDensity = 'roomy';
const NO_LOOK: LabLook = {};
const useNoLook = (): LabLook => NO_LOOK;

/** The look of the workshop's lab at `globals`, which a capture of a story in it takes too. No theme is labkit's. */
export function useLabLook(config: LookConfig | undefined, globals: StoryGlobals): { theme: Theme | undefined; density: LabDensity } {
  const themeFor = config?.labTheme;
  const plain = useMemo(() => themeFor?.(globals), [themeFor, globals]);
  const useLive = config?.useLabTheme ?? useNoLook;
  const live = useLive(globals);
  return { theme: live.theme ?? plain, density: live.density ?? LAB_DENSITY };
}
