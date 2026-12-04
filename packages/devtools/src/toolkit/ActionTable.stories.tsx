import type { Meta, StoryObj } from '@weasel-js/forge';
import { ActionTable } from './ActionTable';
import { ACTIONS } from './toolkit.fixtures';

const meta: Meta<typeof ActionTable> = {
  title: 'devtools/ActionTable',
  component: ActionTable,
  args: { actions: ACTIONS },
};
export default meta;

type Story = StoryObj<typeof ActionTable>;

export const Default: Story = {};
export const Empty: Story = { args: { actions: [] } };
