import type { Meta, StoryObj } from '@weasel-js/forge';
import { type ReactNode, useState } from 'react';
import { PropertyAutoReadout, PropertyRow, RowScope } from '@weasel-js/ui/components/Properties';

const meta: Meta<typeof PropertyAutoReadout> = {
  title: 'ui/Properties/PropertyAutoReadout',
  component: PropertyAutoReadout,
};
export default meta;

type Story = StoryObj<typeof PropertyAutoReadout>;

/** A row whose label pins and unpins it, reading out the value it came to while it is auto. */
function CountRow({ value }: { value: ReactNode }) {
  const [auto, setAuto] = useState(true);
  return (
    <RowScope auto={auto} onAutoChange={setAuto}>
      <PropertyRow label="Count" layout="inline" readout={auto ? <PropertyAutoReadout value={value} /> : undefined}>
        <input type="text" defaultValue="8" />
      </PropertyRow>
    </RowScope>
  );
}

/** An auto row that reads out the value it came to: the word in the label's case, the value as written. */
export const Default: Story = {
  args: { value: '12' },
  render: (args) => <CountRow value={args.value} />,
};
