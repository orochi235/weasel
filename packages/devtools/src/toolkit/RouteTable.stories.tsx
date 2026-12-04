import type { Meta, StoryObj } from '@weasel-js/forge';
import { RouteTable } from './RouteTable';
import { ROUTES, SLOTS } from './toolkit.fixtures';

const meta: Meta<typeof RouteTable> = {
  title: 'devtools/RouteTable',
  component: RouteTable,
  args: { routes: ROUTES, slots: SLOTS },
};
export default meta;

type Story = StoryObj<typeof RouteTable>;

export const Default: Story = {};
export const Empty: Story = { args: { routes: [] } };
