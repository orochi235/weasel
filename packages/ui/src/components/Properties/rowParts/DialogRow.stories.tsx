import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { TextArea } from '@weasel-js/ui/components/TextArea';
import { DialogRow, PropertyList } from '@weasel-js/ui/components/Properties';

const meta: Meta<typeof DialogRow> = {
  title: 'ui/Properties/DialogRow',
  component: DialogRow,
};
export default meta;
type Story = StoryObj<typeof DialogRow>;

/** The body edits the value as it goes; Done and Escape both just close. */
export const Live: Story = {
  render: (args) => {
    const [text, setText] = useState('a, b');
    return (
      <PropertyList>
        <DialogRow {...args} label="Globs" summary={text}>
          <TextArea aria-label="Globs" value={text} onChange={setText} />
        </DialogRow>
      </PropertyList>
    );
  },
};

/** The body edits a draft: Done keeps it, and Cancel or Escape drops it. */
export const Cancelable: Story = {
  render: (args) => {
    const [text, setText] = useState('a, b');
    const [draft, setDraft] = useState(text);
    return (
      <PropertyList>
        <DialogRow {...args}
          label="Globs"
          summary={text}
          onOpen={() => setDraft(text)}
          onDone={() => setText(draft)}
          onCancel={() => setDraft(text)}
        >
          <TextArea aria-label="Globs" value={draft} onChange={setDraft} />
        </DialogRow>
      </PropertyList>
    );
  },
};
