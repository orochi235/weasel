import { COLOR_SPACES, type ColorSpace } from '@weasel-js/paint';
import { FitLabel } from '../FitLabel';
import type { SegmentedBarItem } from '../Segmented';

/** Each space's name, and a shorter one for a bar with no room for five of them. */
const NAMES: Readonly<Record<ColorSpace, readonly [name: string, short?: string]>> = {
  rgb: ['sRGB'], 'srgb-linear': ['Linear sRGB', 'Linear'], hsl: ['HSL'], oklab: ['OKLab', 'Lab'], oklch: ['OKLCh', 'LCh'],
};

/** Every space a gradient can blend in, as the segments of a blend-space switch. */
export const BLEND_SPACES: readonly SegmentedBarItem<ColorSpace>[] = COLOR_SPACES.map((value) => {
  const [name, short] = NAMES[value];
  return { value, label: short === undefined ? name : <FitLabel forms={[name, short]} />, ariaLabel: name };
});
