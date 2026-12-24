import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { Badge } from '@weasel-js/ui/components/Badge';
import { Button } from '@weasel-js/ui/components/Button';
import { Code } from '@weasel-js/ui/components/Code';
import { KeySequence } from '@weasel-js/ui/components/Keycaps';
import { PropertyField, PropertyList } from '@weasel-js/ui/components/Properties';
import { DetailList, DetailRow } from '@weasel-js/ui/components/DetailList';
import s from './DetailList.stories.module.css';

const meta: Meta<typeof DetailList> = {
  title: 'ui/DetailList',
  component: DetailList,
  args: { layout: 'inline' },
  argTypes: { layout: { control: 'inline-radio', options: ['inline', 'block'] } },
};
export default meta;
type Story = StoryObj<typeof DetailList>;

const SOURCE = 'packages/editing/src/tools/select/collapseDeferred.ts';

function CopySource() {
  const [status, setStatus] = useState('');
  const copy = async () => {
    try {
      if (!navigator.clipboard) {
        setStatus('Could not copy the source path.');
        return;
      }
      await navigator.clipboard.writeText(SOURCE);
      setStatus('Source path copied.');
    } catch {
      setStatus('Could not copy the source path.');
    }
  };
  return (
    <>
      <Button variant="link" aria-label={`Copy ${SOURCE}`} onClick={() => void copy()}>{SOURCE}</Button>
      <span role="status">{status}</span>
    </>
  );
}

const rows = (
  <>
    <DetailRow label="id"><Code>select.collapseDeferred</Code></DetailRow>
    <DetailRow label="kind"><Badge emphasis="high" size="xs">action</Badge></DetailRow>
    <DetailRow label="shortcut"><KeySequence keys={[{ label: '⌘' }, { label: '⇧' }, { label: 'G' }]} variant="inverse" /></DetailRow>
    <DetailRow label="requires">
      {['selection'].map((d) => <Code key={d}>{d}</Code>)}
    </DetailRow>
    <DetailRow label="source">
      <CopySource />
    </DetailRow>
    <DetailRow label="description">
      Collapses a pending multi-selection to the node under the pointer once the drag threshold is not crossed.
    </DetailRow>
  </>
);

/** Values are any run of elements; a long one wraps inside the value column. */
export const Default: Story = {
  render: (args) => <div className={s.frame}><DetailList {...args}>{rows}</DetailList></div>,
};

/** A title heads the list and names it. */
export const WithTitle: Story = {
  render: (args) => <div className={s.frame}><DetailList {...args} title="Action">{rows}</DetailList></div>,
};

/** `block` stacks each label over its value, for a column too narrow for a rail. */
export const Block: Story = {
  args: { layout: 'block' },
  render: (args) => <div className={s.narrow}><DetailList {...args}>{rows}</DetailList></div>,
};

/** `values="figures"` right-aligns each value in tabular numerals with spaces
 *  kept; a figure space (U+2007) pads a short number onto the decimal point.
 *  A grade dot repeats what the value says, and an absent value holds its row
 *  with a dash. */
export const Figures: Story = {
  render: (args) => (
    <div className={s.frame}>
      <DetailList {...args} values="figures">
        <DetailRow label="Lock margin" grade="success">locked +47.9°</DetailRow>
        <DetailRow label="Score">{' 0.145'}</DetailRow>
        <DetailRow label="Error" grade="danger">over 12.345</DetailRow>
        <DetailRow label="Cursor" />
      </DetailList>
    </div>
  ),
};

/** One `--wzl-params-label-width` on an ancestor puts a detail list's labels and a
 *  property list's inline labels on the same rail. */
export const SharesThePropertyRail: Story = {
  render: function SharesThePropertyRail(args) {
    const [name, setName] = useState('Rectangle');
    const [opacity, setOpacity] = useState(100);
    return (
      <div className={s.rail}>
        <DetailList {...args} title="Read-only">
          <DetailRow label="id"><Code>rect-12</Code></DetailRow>
          <DetailRow label="kind"><Badge size="xs">shape</Badge></DetailRow>
        </DetailList>
        <PropertyList>
          <PropertyField kind="string" label="Name" layout="inline" value={name} onChange={setName} />
          <PropertyField kind="number" label="Opacity" layout="inline" value={opacity} onChange={setOpacity} />
        </PropertyList>
      </div>
    );
  },
};
