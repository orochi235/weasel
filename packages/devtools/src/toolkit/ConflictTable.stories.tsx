import type { Meta, StoryObj } from '@weasel-js/forge';
import { ConflictTable } from './ConflictTable';
import { CONFLICTS } from './toolkit.fixtures';

const meta: Meta<typeof ConflictTable> = {
  title: 'devtools/ConflictTable',
  component: ConflictTable,
  args: { conflicts: CONFLICTS },
};
export default meta;

type Story = StoryObj<typeof ConflictTable>;

export const Default: Story = {};
export const NoConflicts: Story = { args: { conflicts: [] } };
