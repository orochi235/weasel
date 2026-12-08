import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { ToolRail, type ToolRailItem, type ToolRailProps } from '@weasel-js/ui/components/ToolRail';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Icon } from '@weasel-js/ui/components/Icon';
import { icon } from '../../icons.gen';

const meta: Meta<typeof ToolRail> = {
  title: 'ui/ToolRail',
  component: ToolRail,
};
export default meta;

type Story = StoryObj<typeof ToolRail>;

const TOOLS = [
  { id: 'select', label: 'Select', icon: icon('editing:select'), shortcut: { key: 'v' }, group: 'pick' },
  { id: 'lasso', label: 'Lasso', icon: icon('editing:lasso'), shortcut: { key: 'l' }, group: 'pick' },
  { id: 'pen', label: 'Pen', icon: icon('core:pen'), shortcut: { key: 'p' }, group: 'draw' },
  { id: 'text', label: 'Text', icon: icon('core:text'), shortcut: { key: 't' }, group: 'draw' },
  { id: 'hand', label: 'Hand', icon: icon('core:hand'), shortcut: { key: 'h' }, group: 'view' },
] as const;

/** A rail holding its own selection, the way any consumer of items does. */
function Demo(props: Partial<ToolRailProps> & { withStack?: boolean; withCommand?: boolean }) {
  const { withStack, withCommand, ...rest } = props;
  const [active, setActive] = useState('select');
  const [grid, setGrid] = useState(false);
  const buttons = TOOLS.map((t) => ({ ...t, active: active === t.id, onPress: () => setActive(t.id) }));
  const shapes = [
    { id: 'rect', label: 'Rect', icon: icon('editing:rect') },
    { id: 'ellipse', label: 'Ellipse', icon: icon('editing:ellipse') },
    { id: 'star', label: 'Star', icon: icon('editing:star') },
  ].map((t) => ({ ...t, active: active === t.id, onPress: () => setActive(t.id) }));
  const items: ToolRailItem[] = [
    ...buttons,
    ...(withStack ? [{ id: 'shapes', group: 'draw', members: shapes }] : []),
    // A slot rather than a button: a rail button's `active` reads as the current tool, and a command toggles.
    ...(withCommand ? [{
      id: 'grid',
      render: () => <ActionButton form="bar" label="Grid" icon={<Icon name={icon('ui:grid')} />} active={grid} onPress={() => setGrid((g) => !g)} />,
    }] : []),
  ];
  return <ToolRail {...rest} items={items} />;
}

export const Default: Story = { render: (args) => <Demo {...args} /> };
export const Horizontal: Story = { args: { orientation: 'horizontal' }, render: (args) => <Demo {...args} /> };
export const Columns: Story = { args: { columns: 2 }, render: (args) => <Demo {...args} /> };
export const WithStack: Story = { render: (args) => <Demo {...args} withStack /> };
/** A command in a slot announces its own on/off state (`aria-pressed`); it never takes the rail's selection. */
export const WithCommand: Story = { render: (args) => <Demo {...args} withCommand /> };
export const Disabled: Story = {
  render: () => (
    <ToolRail items={[
      { id: 'select', label: 'Select', icon: icon('editing:select'), active: true, onPress: () => {} },
      { id: 'pen', label: 'Pen', icon: icon('core:pen'), disabled: true, disabledReason: 'Locked layer', onPress: () => {} },
    ]} />
  ),
};
