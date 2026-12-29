import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { ComboBox, ComboBoxItem, type ComboBoxProps } from '@weasel-js/ui/components/ComboBox';
import { useAsyncOptions } from '@weasel-js/ui';
import { Button } from '@weasel-js/ui/components/Button';
import s from './ComboBox.stories.module.css';

const meta: Meta<typeof ComboBox> = {
  title: 'ui/ComboBox',
  component: ComboBox,
};
export default meta;

/** A story's args less its rows, which each story gives one way or the other: a component takes `options` or
 *  `children`, never both, and args typed for either would carry the other. */
function shared<P extends { options?: unknown; children?: unknown }>({ options: _options, children: _children, ...rest }: P): Omit<P, 'options' | 'children'> {
  return rest;
}

type Story = StoryObj<typeof ComboBox>;

const COLORS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
  { value: 'b', label: 'Blue' },
  { value: 'k', label: 'Black' },
  { value: 'w', label: 'White' },
];

export const OptionsArray: Story = {
  args: { label: 'Color', options: COLORS, placeholder: 'Type to filter…' },
};

export const ExplicitChildren: Story = {
  args: { label: 'Color', defaultSelectedKey: 'g' },
  render: (args) => (
    <ComboBox {...shared(args)}>
      <ComboBoxItem id="r">Red</ComboBoxItem>
      <ComboBoxItem id="g">Green</ComboBoxItem>
      <ComboBoxItem id="b" disabled>Blue (unavailable)</ComboBoxItem>
    </ComboBox>
  ),
};

export const Controlled: Story = {
  render: (args) => {
    const [v, setV] = useState<string | null>('r');
    return (
      <ComboBox<string>
        {...shared(args as Extract<ComboBoxProps, { options: unknown }>)}
        label={`Color (= ${v ?? '∅'})`}
        options={COLORS}
        selectedKey={v}
        onSelectionChange={setV}
      />
    );
  },
};

/** The two rows differ only in `width`. `fit` takes what its widest option —
 *  "Vermilion" — needs and leaves the rest of the row to its neighbors; the
 *  default `fill` swallows the slack and squeezes them to min-content. */
export const FitWidth: Story = {
  render: (args) => (
    <div className={s.rows}>
      <div className={s.row}>
        <Button variant="ghost">Add trial</Button>
        <ComboBox {...shared(args)}
          aria-label="Fits its options"
          width="fit"
          placeholder="Filter…"
          options={[...COLORS, { value: 'v', label: 'Vermilion' }]}
        />
        <span>tail</span>
      </div>
      <div className={s.row}>
        <Button variant="ghost">Add trial</Button>
        <ComboBox {...shared(args)}
          aria-label="Fills the row"
          width="fill"
          placeholder="Filter…"
          options={[...COLORS, { value: 'v', label: 'Vermilion' }]}
        />
        <span>tail</span>
      </div>
    </div>
  ),
};

/** A ranked corpus behind a slow link: stale rows stay, marked pending. */
const PARTS = [
  { value: '3001', label: '3001 — Brick 2 x 4' },
  { value: '3002', label: '3002 — Brick 2 x 3' },
  { value: '3003', label: '3003 — Brick 2 x 2' },
  { value: '3004', label: '3004 — Brick 1 x 2' },
  { value: '3005', label: '3005 — Brick 1 x 1' },
];

export const AsyncOptions: Story = {
  render: (args) => {
    const [committed, setCommitted] = useState<string>('—');
    const async = useAsyncOptions<string>({
      debounceMs: 150,
      load: (query) =>
        new Promise((resolve) =>
          setTimeout(
            // A pick puts the label in the input, and that text comes back as the next query.
            () => resolve(PARTS.filter((p) => p.value.startsWith(query) || p.label.startsWith(query))),
            600,
          ),
        ),
    });
    return (
      <div className={s.stack}>
        <ComboBox {...shared(args as Extract<ComboBoxProps, { options: unknown }>)}
          label="Part"
          placeholder="Type a part number…"
          allowsCustomValue
          filter="none"
          options={async.options}
          loading={async.loading}
          loadError={async.loadError}
          inputValue={async.inputValue}
          onInputChange={async.onInputChange}
          onCommit={(c) => setCommitted(c.source === 'option' ? c.key : c.text)}
          emptyLabel="No parts"
          errorLabel="Couldn't load parts"
        />
        <span>Committed: {committed}</span>
      </div>
    );
  },
};

export const LoadFailed: Story = {
  render: (args) => {
    const async = useAsyncOptions<string>({
      debounceMs: 0,
      load: () => Promise.reject(new Error('offline')),
    });
    return (
      <ComboBox {...shared(args)}
        label="Part"
        placeholder="Type anything…"
        filter="none"
        options={async.options}
        loading={async.loading}
        loadError={async.loadError}
        inputValue={async.inputValue}
        onInputChange={async.onInputChange}
        errorLabel="Couldn't load parts"
      />
    );
  },
};
