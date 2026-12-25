import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { ToolbarDock, type DockBar, type DockSpec, type ToolbarLayout } from '@weasel-js/ui/components/ToolbarDock';
import s from './ToolbarDock.stories.module.css';

const meta: Meta<typeof ToolbarDock> = {
  title: 'ui/ToolbarDock',
  component: ToolbarDock,
};
export default meta;

const DOCKS: DockSpec[] = [
  { id: 'top', edge: 'top' },
  { id: 'left', edge: 'left' },
];

const BARS: DockBar[] = [
  {
    id: 'history',
    label: 'History',
    docks: ['top', 'left'],
    vertical: true,
    render: (o) => (
      <Bar label="History" orientation={o}>
        <Button variant="ghost">Undo</Button>
        <Button variant="ghost">Redo</Button>
      </Bar>
    ),
  },
  {
    id: 'tools',
    label: 'Tools',
    docks: ['left', 'top'],
    vertical: true,
    render: (o) => (
      <Bar label="Tools" orientation={o}>
        <Button variant="ghost">Select</Button>
        <Button variant="ghost">Pen</Button>
      </Bar>
    ),
  },
];

/** Toolbars in docks round a workspace. Drag a bar by its handle to another dock, or Alt+arrows on the handle. */
export const Docked: StoryObj<typeof ToolbarDock> = {
  render: function Render() {
    const [layout, setLayout] = useState<ToolbarLayout>();
    return (
      <div className={s.frame}>
        <ToolbarDock docks={DOCKS} bars={BARS} layout={layout} onLayoutChange={setLayout} movable>
          <div className={s.workspace}>Workspace</div>
        </ToolbarDock>
      </div>
    );
  },
};
