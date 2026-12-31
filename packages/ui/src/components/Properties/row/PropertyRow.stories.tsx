import type { Meta, StoryObj } from '@weasel-js/forge';
import { Input } from '@weasel-js/ui/components/Input';
import { PropertyRow, RowScope } from '@weasel-js/ui/components/Properties';
import { SideBySide } from '../layouts.story';
import st from './PropertyRow.stories.module.css';

const meta: Meta<typeof PropertyRow> = {
  title: 'ui/Properties/PropertyRow',
  component: PropertyRow,
};
export default meta;
type Story = StoryObj<typeof PropertyRow>;

export const BothLayouts: Story = {
  render: (args) => (
    <SideBySide
      block={
        <PropertyRow {...args} label="Custom control">
          <input type="text" placeholder="anything goes" defaultValue="foo" />
        </PropertyRow>
      }
      inline={
        <PropertyRow {...args} label="Custom control" layout="inline">
          <input type="text" placeholder="anything goes" defaultValue="foo" />
        </PropertyRow>
      }
    />
  ),
};

export const WithReadout: Story = {
  args: {
    label: 'Tempo',
    readout: '120 bpm',
    children: <button type="button">Tap</button>,
  },
  render: (args) => (
    <div className={st.column}>
      <PropertyRow {...args} />
    </div>
  ),
};

/** A validation message sits under the control, across the row, in either layout. The kit's `Input` takes the
 *  row's error through `useFieldControl`, so it is marked invalid and described by the message. */
export const WithError: Story = {
  render: (args) => (
    <SideBySide
      block={
        <RowScope error="needs a name">
          <PropertyRow {...args} label="Name">
            <Input />
          </PropertyRow>
        </RowScope>
      }
      inline={
        <RowScope error="needs a name">
          <PropertyRow {...args} label="Name" layout="inline">
            <Input />
          </PropertyRow>
        </RowScope>
      }
    />
  ),
};

export const Variants: Story = {
  tags: ['gallery'],
  render: (args) => (
    <div className={st.stack}>
      <PropertyRow {...args} label="Default" readout="42">
        <input type="text" defaultValue="hello" />
      </PropertyRow>
      <PropertyRow {...args} label="Color variant" variant="color">
        <input type="color" defaultValue="#b08adb" />
      </PropertyRow>
      <PropertyRow {...args} label="Checkbox variant" variant="checkbox">
        <input type="checkbox" defaultChecked />
      </PropertyRow>
    </div>
  ),
};

/** The help tooltip ends with what the row reads when it is auto: under the
 *  description on a pinned row, and alone on a row with none. The second row is
 *  auto now, so its readout shows the same word. */
export const AutoValue: Story = {
  render: (args) => (
    // Headroom for the tooltip, which opens above its row.
    <div className={st.stackBelowTips}>
      <RowScope autoValue="13.3333" onAutoChange={() => {}}>
        <PropertyRow {...args}
          label="Gap"
          layout="inline"
          description="Space between tiles, in pixels."
        >
          <input type="text" defaultValue="12" />
        </PropertyRow>
      </RowScope>
      <RowScope auto autoValue="4" onAutoChange={() => {}}>
        <PropertyRow {...args} label="Columns" layout="inline" readout="auto">
          <input type="text" defaultValue="3" />
        </PropertyRow>
      </RowScope>
    </div>
  ),
};
