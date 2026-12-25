import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { pref, type PrefGroup, type PrefKind, type PrefLeaf } from '@weasel-js/prefs';
import { METRIC_MM } from '@weasel-js/quantity';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';

const meta: Meta<typeof PrefsForm> = {
  title: 'ui/Prefs',
  component: PrefsForm,
};
export default meta;

type Story = StoryObj<typeof PrefsForm>;

const ACTIONS: Action[] = [
  { id: 'sample.first', label: 'First', group: 'sample', invoker: { timing: 'immediate', run: () => {} } },
  { id: 'sample.second', label: 'Second', group: 'sample', invoker: { timing: 'immediate', run: () => {} } },
];

const leaf = (kind: string, name: string, def: unknown, rest: object = {}): PrefLeaf => ({ kind, name, description: kind, default: def, ...rest }) as PrefLeaf;

const side = (kind: string, name: string) =>
  leaf('object', name, { size: 1 }, { description: kind, children: { size: pref.number('Size', 1, { min: 0 }) } });

/** One leaf of each built-in kind, so a kind added to `PrefKind` fails to compile here until it is shown. */
const KINDS: Record<PrefKind, PrefLeaf> = {
  boolean: leaf('boolean', 'Boolean', true),
  number: leaf('number', 'Number', 4, { min: 0, max: 10, control: 'slider' }),
  string: leaf('string', 'String', 'Text'),
  enum: leaf('enum', 'Enum', 'b', { options: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((value) => ({ value, label: `Option ${value.toUpperCase()}` })) }),
  color: leaf('color', 'Color', '#5841b8'),
  paint: leaf('paint', 'Paint', { fill: 'solid', color: '#1d4ed8' }),
  quantity: leaf('quantity', 'Quantity', { value: 12, unit: 'mm' }, { units: METRIC_MM, min: 0 }),
  object: side('object', 'Object'),
  list: leaf('list', 'List', [1, 2], { item: pref.number('Item', 1) }),
  map: leaf('map', 'Map', { left: 1 }, { item: pref.number('Entry', 1) }),
  union: leaf('union', 'Union', { type: 'dot', size: 1 }, { tag: 'type', variants: { dot: side('', 'Dot'), bar: side('', 'Bar') } }),
  field: leaf('field', 'Field reference', 'number'),
  alias: leaf('alias', 'Alias of Number', undefined, { of: 'number' }),
  action: leaf('action', 'Action', undefined, { action: 'sample.first' }),
  actions: leaf('actions', 'Action group', undefined, { group: 'sample' }),
  label: leaf('label', 'A label: text among the rows, holding no value.', undefined),
  separator: leaf('separator', '', undefined),
};

const SCHEMA: PrefGroup = pref.group('Every kind', {
  ...KINDS,
  ramp: {
    ...pref.ramp('Color ramp', 'viridis', {
      viridis: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
      ember: ['#3a3a3f', '#e8c478'],
      ice: ['#12233a', '#a9e2f3'],
      accent: ['var(--wzl-surface)', 'var(--wzl-accent)'],
    }),
    description: 'enum whose options carry a ramp',
  },
  family: leaf('font-family', 'Font family', 'Inter'),
  weight: leaf('font-weight', 'Font weight', 400),
});

/** One pref of every kind a schema can hold without a renderer of the app's own, each row described by its kind. */
export const EveryKind: Story = {
  tags: ['gallery'],
  render: function EveryKindStory() {
    const [values, setValues] = useState<Record<string, unknown>>({});
    return (
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <PrefsForm schema={SCHEMA} values={values} onChange={(path, value) => setValues((prev) => ({ ...prev, [path]: value }))} />
      </ActionsProvider>
    );
  },
};
