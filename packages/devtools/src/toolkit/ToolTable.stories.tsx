import type { Meta, StoryObj } from '@weasel-js/forge';
import { ToolTable } from './ToolTable';
import { SHORTCUTS, SLOTS, TOOLS } from './toolkit.fixtures';

const meta: Meta<typeof ToolTable> = {
  title: 'devtools/ToolTable',
  component: ToolTable,
  args: { tools: TOOLS, slots: SLOTS, shortcuts: SHORTCUTS },
};
export default meta;

type Story = StoryObj<typeof ToolTable>;

export const Default: Story = {};
export const Empty: Story = { args: { tools: [], slots: { registry: [], ambient: [] }, shortcuts: {} } };
