import type { Meta, StoryObj } from '@weasel-js/forge';
import { RampSwatch } from '@weasel-js/ui/components/RampSwatch';

const meta: Meta<typeof RampSwatch> = {
  title: 'ui/RampSwatch',
  component: RampSwatch,
};
export default meta;

type Story = StoryObj<typeof RampSwatch>;

export const Sequential: Story = {
  args: { ramp: { colors: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'] } },
};

export const ThemeColors: Story = {
  args: { ramp: { colors: ['var(--wzl-surface)', 'var(--wzl-accent)'] } },
};
