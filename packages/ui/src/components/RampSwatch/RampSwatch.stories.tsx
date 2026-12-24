import type { Meta, StoryObj } from '@weasel-js/forge';
import { RampSwatch } from '@weasel-js/ui/components/RampSwatch';

const meta: Meta<typeof RampSwatch> = {
  title: 'ui/RampSwatch',
  component: RampSwatch,
};
export default meta;

type Story = StoryObj<typeof RampSwatch>;

export const Sequential: Story = {
  args: { ramp: { stops: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'], interpolate: 'oklch' } },
};

export const ThemeColors: Story = {
  args: { ramp: { stops: ['var(--wzl-surface)', 'var(--wzl-accent)'], interpolate: 'oklch' } },
};

export const LongerHue: Story = {
  args: { ramp: { stops: ['#ff0000', '#0000ff'], interpolate: 'oklch', hue: 'longer' } },
};

export const Eased: Story = {
  args: { ramp: { stops: ['#12233a', { offset: 1, color: '#a9e2f3', ease: { steps: 5, jump: 'none' } }], interpolate: 'oklch' } },
};
