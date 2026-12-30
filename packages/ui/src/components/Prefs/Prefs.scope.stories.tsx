import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { pref, prefScopeCounts, PREF_ELSE, type PrefGroup, type PrefLeaf, type PrefLineage } from '@weasel-js/prefs';
import { usePrefsState, usePrefsStore } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { PathPicker } from '@weasel-js/ui/components/PathPicker';
import { PrefsForm, type PrefsFormProps } from '@weasel-js/ui/components/Prefs';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';

/** The places a gate may differ in: every repository, and the areas of one. */
const PLACES = [
  { value: PREF_ELSE, label: 'All' },
  { value: 'skulkr', label: 'skulkr', parent: PREF_ELSE },
  { value: 'weasel', label: 'weasel', parent: PREF_ELSE },
  { value: 'weasel/ui', label: 'ui', parent: 'weasel' },
  { value: 'weasel/ui/Slider', label: 'ui.Slider', parent: 'weasel/ui' },
  { value: 'weasel/core', label: 'core', parent: 'weasel' },
];
const LINEAGE: PrefLineage = { place: (id) => PLACES.find(({ value }) => value === id)?.parent };
const BY_PLACE = [{ selector: 'place' }];

const at = ($in: Record<string, unknown>, all: unknown) => ({ $by: 'place', $in, $else: all });

const GATES: PrefGroup = {
  name: 'Stop gates',
  admits: ['place'],
  children: {
    unseen: { kind: 'number', name: 'Unseen', description: 'Stop once fewer lines than this are unread.', default: 40, min: 0, scopes: BY_PLACE },
    nextNew: { kind: 'number', name: 'Next new', description: 'Stop once a pass is expected to find fewer than this.', default: 1, min: 0, step: 0.1, scopes: BY_PLACE },
    price: { kind: 'number', name: 'Price', description: 'Stop once one finding costs more than this.', default: 1.5, min: 0, step: 0.1, scopes: BY_PLACE },
    passes: { kind: 'number', name: 'Most passes', description: 'Stop after this many.', default: 10, min: 1, scopes: BY_PLACE },
    quiet: { kind: 'boolean', name: 'Quiet at night', description: 'One setting for every place.', default: true },
  },
};
const HELD = {
  unseen: at({ weasel: 25, 'weasel/ui': 12 }, 40),
  price: at({ 'weasel/ui/Slider': 3 }, 1.5),
  nextNew: at({ weasel: 0.5 }, 1),
};

interface PlacesFormProps extends Pick<PrefsFormProps, 'layout' | 'disabled' | 'readOnly' | 'renderers'> {
  schema: PrefGroup;
  /** What the store holds when the story opens, by path. */
  held: Record<string, unknown>;
  /** Where the form opens: an id of a place, `PREF_ELSE` for the value every place shares. */
  place: string;
  width: number;
}

/** An app with settings per place: the path to the one picked, and the form for it. */
function PlacesForm({ schema, held, place: first, width, ...form }: PlacesFormProps) {
  const [storage] = useState(() => createMemoryAdapter(new Map(Object.entries(held))));
  const store = usePrefsStore(schema, { storage, prefix: '', lineage: LINEAGE });
  const [place, setPlace] = useState(first);
  const option = place === PREF_ELSE ? undefined : place;
  const bound = usePrefsState(store, { scope: { selector: 'place', option, label: (id) => PLACES.find(({ value }) => value === id)?.label } });
  const setAt = (id: string): string | undefined => {
    const count = prefScopeCounts(store, { selector: 'place' }).get(id);
    return count === undefined ? undefined : `${count} set here`;
  };
  return (
    <div style={{ width, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
      <PathPicker aria-label="Place" items={PLACES} value={place} onChange={setPlace} note={setAt} />
      <PrefsForm {...form} {...bound.form} onScopeChange={(to) => setPlace(to ?? PREF_ELSE)} />
    </div>
  );
}

const meta: Meta<typeof PlacesForm> = {
  title: 'ui/Prefs',
  component: PlacesForm,
  args: { schema: GATES, held: HELD, place: 'weasel/ui', layout: 'list', width: 520 },
};
export default meta;

type Story = StoryObj<typeof PlacesForm>;

/** Gates that may differ per repository and per area, open on one area: a value of its own, two it follows, and one an
 *  area below it differs from. */
export const StopGates: Story = {};

const leaf = (kind: string, name: string, def: unknown, rest: object = {}): PrefLeaf =>
  ({ kind, name, description: '', default: def, scopes: BY_PLACE, ...rest }) as PrefLeaf;

const SIZES = [{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }];

const KINDS: PrefGroup = {
  name: 'Every kind',
  admits: ['place'],
  children: {
    mode: { ...pref.enum('Mode', 'dark', ['dark', 'light']) },
    values: {
      name: 'Values',
      children: {
        number: leaf('number', 'Number', 4),
        slider: leaf('number', 'Slider', 4, { min: 0, max: 10, control: 'slider' }),
        toggle: leaf('boolean', 'Toggle', true),
        color: leaf('color', 'Color', '#5841b8'),
        text: leaf('string', 'Text', 'Words'),
        long: leaf('string', 'Text area', 'Words over lines', { control: 'textarea' }),
        choice: leaf('enum', 'Choice', 'a', { options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }),
        split: leaf('number', 'Split by mode', 4, { scopes: [{ selector: 'place' }, { selector: 'mode' }] }),
        alias: leaf('alias', 'Alias of Number', undefined, { of: 'values.number', scopes: undefined }),
        block: leaf('string', 'Block', 'Words with no label line', { control: 'textarea', block: true }),
        own: leaf('app-size', 'App’s own', 's'),
        action: leaf('action', 'Action', undefined, { run: () => {}, scopes: undefined }),
      },
    },
    parts: {
      name: 'Parts',
      children: {
        object: leaf('object', 'Object', { size: 1 }, { children: { size: pref.number('Size', 1) } }),
        list: leaf('list', 'List', [1, 2], { item: pref.number('Item', 1) }),
        map: leaf('map', 'Map', { left: 1 }, { item: pref.number('Entry', 1) }),
      },
    },
    bar: {
      name: 'Bar',
      as: 'bar',
      children: { size: leaf('number', 'Size', 12), bold: leaf('boolean', 'Bold', false), ink: leaf('color', 'Ink', '#1d4ed8') },
    },
  },
};

/** Each kind of row at one place, half of them its own and half from elsewhere: where the dot, the reset, and the note sit. An
 *  action has no value to differ, so its row is there at All alone. */
export const PlacesEveryKind: Story = {
  args: {
    schema: KINDS,
    renderers: {
      'app-size': ({ pref: { name }, value, setValue, disabled }) => (
        <SegmentedBar aria-label={name} items={SIZES} value={value as string} disabled={disabled} onChange={(next) => next && setValue(next)} />
      ),
    },
    held: {
      'values.slider': at({ 'weasel/ui': 7 }, 4),
      'values.color': at({ 'weasel/ui': '#1d4ed8' }, '#5841b8'),
      'values.long': at({ 'weasel/ui': 'Its own words' }, 'Words over lines'),
      'values.split': at({ 'weasel/ui': { $by: 'mode', $in: { dark: 3 } } }, 4),
      'values.block': at({ 'weasel/ui': 'Its own block of words' }, 'Words with no label line'),
      'values.number': at({ skulkr: 1, 'weasel/ui/Slider': 9 }, 4),
      'parts.object': at({ 'weasel/ui': { size: 3 } }, { size: 1 }),
      'bar.size': at({ 'weasel/ui': 14 }, 12),
    },
  },
};
