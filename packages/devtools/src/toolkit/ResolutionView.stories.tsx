import type { Meta, StoryObj } from '@weasel-js/forge';
import { ResolutionView } from './ResolutionView';
import { ACTIONS, TOOLS } from './toolkit.fixtures';

const meta: Meta<typeof ResolutionView> = {
  title: 'devtools/ResolutionView',
  component: ResolutionView,
  args: { tools: TOOLS, actions: ACTIONS, activeToolId: 'select', apple: true },
};
export default meta;

type Story = StoryObj<typeof ResolutionView>;

/** A drag on a selected body: the active tool's move fires, and the ambient pan sits below it. */
export const Default: Story = {};
/** With the pen active, a drag on its anchor chrome reaches a predicate binding, marked approximate. */
export const PenActive: Story = { args: { activeToolId: 'pen', startInput: { target: 'affordance:anchor' } } };
/** A held hotkey tool outranks the active one: the hand's drag fires over select's move. */
export const HotkeyHeld: Story = { args: { hotkeyStack: ['hand'] } };
