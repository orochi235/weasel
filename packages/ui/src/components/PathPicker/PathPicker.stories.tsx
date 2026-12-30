import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { PathPicker } from '@weasel-js/ui/components/PathPicker';

const PLACES = [
  { value: 'all', label: 'All' },
  { value: 'skulkr', label: 'skulkr', parent: 'all' },
  { value: 'weasel', label: 'weasel', parent: 'all' },
  { value: 'ui', label: 'ui', parent: 'weasel' },
  { value: 'slider', label: 'ui.Slider', parent: 'ui' },
  { value: 'core', label: 'core', parent: 'weasel' },
];
const SET: Record<string, number> = { weasel: 2, ui: 1, slider: 1 };

const meta: Meta<typeof PathPicker> = {
  title: 'ui/PathPicker',
  component: PathPicker,
  args: { 'aria-label': 'Place', items: PLACES, value: 'ui', note: (value) => (SET[value] ? `${SET[value]} set here` : undefined) },
};
export default meta;

type Story = StoryObj<typeof PathPicker>;

/** Open on an area of one repository. The path's own names go up it, and the last opens every place there is. */
export const Places: Story = {
  render: (args) => {
    const [value, setValue] = useState<string>(args.value);
    return <PathPicker {...args} value={value} onChange={setValue} />;
  },
};
