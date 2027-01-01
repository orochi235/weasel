import type { Meta, StoryObj } from '@weasel-js/forge';
import { namedPrefType } from '@weasel-js/prefs';
import type { CustomKinds } from '@weasel-js/prefs/edit';
import type { LeafRenderer } from '@weasel-js/ui';
import { KindEditor } from '@weasel-js/prefs-editor';
import s from './KindEditor.stories.module.css';

const meta: Meta<typeof KindEditor> = {
  title: 'prefs-editor/KindEditor',
  parameters: { layout: 'fullscreen' },
  component: KindEditor,
};
export default meta;

type Story = StoryObj<typeof KindEditor>;

/** A host's own kind: a rating out of `max`, drawn as stars. */
const KINDS: CustomKinds = {
  rating: {
    default: { kind: 'number', name: 'Default', description: 'The rating a new value starts at.', default: 3, min: 0, max: 5 },
    max: { kind: 'number', name: 'Max', description: 'How many stars there are.', default: 5, min: 1, max: 10, required: true },
  },
};

const rating: LeafRenderer = ({ value, pref, setValue, disabled }) => {
  const max = Number((pref as { max?: number }).max ?? 5);
  return (
    <span className={s.stars} role="radiogroup" aria-label={pref.name}>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" className={s.star} aria-label={`${i + 1}`} aria-checked={i + 1 === Number(value)} role="radio"
          disabled={disabled} onClick={() => setValue(i + 1)}>{i < Number(value) ? '★' : '☆'}</button>
      ))}
    </span>
  );
};

const GAP = namedPrefType('Gap', { kind: 'number', name: 'Gap', description: 'Space between items.', default: 8, min: 0, max: 64, step: 2, unit: { scale: 1, suffix: 'px' } });

const render: Story['render'] = (args) => <div className={s.frame}><KindEditor {...args} /></div>;

export const BuiltIn: Story = { render, args: { startOn: 'number' } };

export const HostKind: Story = { render, args: { kinds: KINDS, renderers: { rating }, types: [GAP], startOn: 'rating' } };
