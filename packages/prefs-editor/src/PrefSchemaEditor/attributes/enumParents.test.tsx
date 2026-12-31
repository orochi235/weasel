import { useState } from 'react';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PrefEnum, PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { nodeAt, printSchema, type SchemaRoot } from '@weasel-js/prefs/edit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { AttributesPane } from './AttributesPane';

afterEach(cleanup);

const MODE = {
  kind: 'enum', name: 'Mode', description: '', default: 'dark',
  options: [{ value: 'dark', label: 'Dark', parent: 'dim' }, { value: 'dusk', label: 'Dusk', parent: 'dark' }, { value: 'light', label: 'Light' }],
  groups: [{ value: 'dim', label: 'Dim' }],
} as const;
const schemaOf = (mode: object): SchemaRoot => ({ name: 'Prefs', children: { mode } }) as unknown as PrefGroup;

/** The editor's form on the pref at `mode`, and that pref as it is left. */
function open(mode: object = MODE) {
  let now = schemaOf(mode);
  const Live = () => {
    const [schema, setSchema] = useState(now);
    now = schema;
    return <AttributesPane schema={schema} onChange={setSchema} paths={['mode']} kinds={['enum', 'number', 'list']} types={[]} custom={{}} onNotice={() => {}} />;
  };
  renderWithIcons(<Live />);
  return { leaf: () => nodeAt(now, 'mode') as unknown as PrefEnum, schema: () => now };
}
const parentsOf = ({ options, groups = [] }: PrefEnum) => Object.fromEntries([...options, ...groups].map(({ value, parent }) => [value, parent]));
const edit = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (name: string, value: string) => fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
const follows = () => {
  fireEvent.click(screen.getByRole('button', { name: /Follows/ }));
  return within(screen.getByRole('listbox'));
};
const add = (list: string, value: string) => {
  type(`Add to ${list}`, value);
  fireEvent.keyDown(screen.getByRole('textbox', { name: `Add to ${list}` }), { key: 'Enter' });
};

describe('what the options of an enum follow', () => {
  it("an option's parent can be picked from the other options and the groups, less those that follow it", () => {
    const { leaf } = open();
    edit('Light');
    const list = follows();
    expect(list.getAllByRole('option').map((each) => each.textContent)).toEqual(['The shared value', 'Dim', 'Dark', 'Dusk']);
    fireEvent.click(list.getByRole('option', { name: 'Dim' }));
    expect(parentsOf(leaf())).toEqual({ dark: 'dim', dusk: 'dark', light: 'dim', dim: undefined });
    cleanup();
    open();
    edit('Dark');
    expect(follows().getAllByRole('option').map((each) => each.textContent)).toEqual(['The shared value', 'Dim', 'Light']);
  });

  it('takes a parent away', () => {
    const { leaf } = open();
    edit('Dusk');
    fireEvent.click(follows().getByRole('option', { name: 'The shared value' }));
    expect(leaf().options[1]).toEqual({ value: 'dusk', label: 'Dusk' });
  });

  it('a group can be added, renamed, and removed, and its members follow the rename and lose the parent on removal', () => {
    const { leaf } = open();
    add('Groups', 'bright');
    expect(leaf().groups).toEqual([{ value: 'dim', label: 'Dim' }, { value: 'bright', label: 'bright' }]);
    edit('Dim');
    type('Value stored', 'low');
    expect(parentsOf(leaf())).toEqual({ dark: 'low', dusk: 'dark', light: undefined, low: undefined, bright: undefined });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Dim' }));
    expect(parentsOf(leaf())).toEqual({ dark: undefined, dusk: 'dark', light: undefined, bright: undefined });
    fireEvent.click(screen.getByRole('button', { name: 'Remove bright' }));
    expect(leaf()).not.toHaveProperty('groups');
  });

  it('members follow an option renamed through a value another already has', () => {
    const { leaf } = open();
    edit('Dark');
    type('Value stored', 'light');
    expect(screen.getByRole('textbox', { name: 'Value stored' })).toHaveAccessibleDescription('Repeats an earlier value');
    expect(parentsOf(leaf())).toEqual(parentsOf(MODE as unknown as PrefEnum));
    type('Value stored', 'dim');
    expect(parentsOf(leaf())).toEqual(parentsOf(MODE as unknown as PrefEnum));
    type('Value stored', 'lights');
    expect(parentsOf(leaf())).toEqual({ lights: 'dim', dusk: 'lights', light: undefined, dim: undefined });
  });

  it('editing a label or moving an option keeps parents and groups', () => {
    const { leaf } = open();
    edit('Dark');
    type('Label shown', 'Night');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Night' }), { key: 'ArrowRight', altKey: true });
    expect(leaf().options.map(({ value }) => value)).toEqual(['dusk', 'dark', 'light']);
    expect(parentsOf(leaf())).toEqual(parentsOf(MODE as unknown as PrefEnum));
  });

  it("edits the groups of a list's entries", () => {
    const { leaf } = open({ kind: 'list', name: 'Modes', description: '', default: [], item: MODE });
    edit('Dim');
    type('Value stored', 'low');
    expect(parentsOf((leaf() as unknown as { item: PrefEnum }).item)).toEqual({ dark: 'low', dusk: 'dark', light: undefined, low: undefined });
  });

  it('the generated code includes both', () => {
    const { schema } = open();
    const code = printSchema(schema());
    expect(code).toMatch(/parent: 'dim'/);
    expect(code).toMatch(/groups: \[\s*\{ value: 'dim', label: 'Dim' \}/);
  });
});

it("a leaf's layers can be edited as a list of names, survive every other edit, and are in the generated code", () => {
  const { leaf, schema } = open({ kind: 'number', name: 'Gap', description: '', default: 1 });
  add('Layers', 'user');
  add('Layers', 'project');
  type('Name', 'Space');
  expect(leaf()).toEqual({ kind: 'number', name: 'Space', description: '', default: 1, layers: ['user', 'project'] } satisfies Partial<PrefLeaf> & { layers: string[] });
  expect(printSchema(schema())).toMatch(/layers: \['user', 'project'\]/);
});
