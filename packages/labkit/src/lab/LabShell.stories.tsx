import type { Meta, StoryObj } from '@weasel-js/forge';
import { LabShell } from '@weasel-js/labkit';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Select } from '@weasel-js/ui/components/Select';

const meta: Meta<typeof LabShell> = {
  title: 'labkit/Lab/LabShell',
  component: LabShell,
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof LabShell>;

export const Default: Story = {
  args: {
    title: 'My Lab',
    children: <p>Body content goes here.</p>,
  },
};

export const WithHeaderActions: Story = {
  args: {
    title: 'My Lab',
    header: (
      <>
        <Button>+ Add</Button>
        <Button>Reset</Button>
      </>
    ),
    children: <p>Body content with header actions.</p>,
  },
};

export const WithFooter: Story = {
  args: {
    title: 'My Lab',
    children: <p>Body content with footer.</p>,
    footer: <span>Status: ready</span>,
  },
};

// LabShell.browser.test checks that these line up.
export const HeaderControlsLineUp: Story = {
  args: {
    title: 'My Lab',
    header: (
      <>
        <Button>Add</Button>
        <SegmentedBar
          aria-label="Mode"
          items={[
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ]}
          value="a"
          onChange={() => {}}
        />
        <Select
          aria-label="Font"
          width="fit"
          selectedKey="oswald"
          options={[{ value: 'oswald', label: 'Oswald' }]}
        />
        <Bar label="Actions" roving>
          <Bar.Group>
            <ActionButton label="Undo" onPress={() => {}} />
          </Bar.Group>
        </Bar>
      </>
    ),
    children: <p>Body content.</p>,
  },
};

// One document serving its pages from the hash: the open route is the one the
// switcher marks, and each entry is a link to its fragment.
export const HashRoutedPages: Story = {
  args: {
    title: 'Registry',
    pages: [
      { href: '/app/', label: 'App' },
      { href: '#/dev/tools', label: 'Tools' },
      { href: '#/dev/registry', label: 'Registry' },
    ],
    path: '/app/#/dev/registry?entry=rect',
    children: <p>Open the title to see the current route marked.</p>,
  },
};
