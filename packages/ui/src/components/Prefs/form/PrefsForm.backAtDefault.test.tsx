import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { openPrefsSync, type PrefGroup } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsForm } from './PrefsForm';

const SCHEMA = {
  name: 'Settings',
  children: {
    title: { kind: 'string', name: 'Title', description: '', default: undefined },
    framed: { kind: 'boolean', name: 'Framed', description: '', default: undefined, control: 'checkbox' },
    turn: { kind: 'number', name: 'Turn', description: '', default: (7 * Math.PI) / 12, unit: { scale: Math.PI / 180, places: 0 } },
    grid: { kind: 'boolean', name: 'Grid', description: '', default: true, control: 'checkbox' },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, auto: { on: true, value: 4 } },
  },
} as unknown as PrefGroup;

const START = { title: undefined, framed: undefined, turn: (7 * Math.PI) / 12, grid: true, gap: 4 };
let held: Record<string, unknown> = {};

/** Over a plain values map, undone by putting the map before the last write back. */
function Plain() {
  const [past, setPast] = useState<Record<string, unknown>[]>([START]);
  held = past.at(-1)!;
  return (
    <>
      <PrefsForm schema={SCHEMA} layout="list" values={held} onChange={(path, value) => setPast((p) => [...p, { ...p.at(-1)!, [path]: value }])} />
      <button type="button" onClick={() => setPast((p) => p.slice(0, -1))}>Undo</button>
    </>
  );
}

function StoreBound() {
  const [store] = useState(() => openPrefsSync(SCHEMA, { storage: createMemoryAdapter(new Map()), prefix: 't.' }));
  const { form } = usePrefsState(store);
  held = store.values() as Record<string, unknown>;
  return <PrefsForm {...form} layout="list" />;
}

const reset = (name: string) => screen.queryByRole('button', { name: `Reset ${name}` });
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const type = (field: HTMLElement, text: string) => {
  act(() => field.focus());
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

describe.each([['a values map', Plain], ['a store', StoreBound]])('a PrefsForm over %s, a leaf edited back to its default', (_, Form) => {
  it('takes the reset from text with no default once it is emptied', async () => {
    renderWithIcons(<Form />);
    const field = screen.getByRole('textbox', { name: 'Title' });
    expect(reset('Title')).toBeNull();
    type(field, 'Hi');
    await waitFor(() => expect(reset('Title')).not.toBeNull());
    type(field, '');
    await waitFor(() => expect(reset('Title')).toBeNull());
    expect(held.title).toBeUndefined();
  });

  it('steps a checkbox with no default past off, which it draws apart from not set, back to not set', () => {
    renderWithIcons(<Form />);
    expect([box('Framed').indeterminate, reset('Framed')]).toEqual([true, null]);
    fireEvent.click(box('Framed'));
    expect([held.framed, box('Framed').checked]).toEqual([true, true]);
    fireEvent.click(box('Framed'));
    expect([held.framed, box('Framed').checked, box('Framed').indeterminate]).toEqual([false, false, false]);
    expect(reset('Framed')).not.toBeNull();
    fireEvent.click(box('Framed'));
    expect([held.framed, box('Framed').indeterminate, reset('Framed')]).toEqual([undefined, true, null]);
  });

  it('takes it from a number whose unit rounds, and from a leaf with a default', async () => {
    renderWithIcons(<Form />);
    const turn = screen.getByRole('spinbutton', { name: 'Turn' });
    type(turn, '30');
    await waitFor(() => expect(reset('Turn')).not.toBeNull());
    type(turn, '105');
    await waitFor(() => expect(reset('Turn')).toBeNull());
    fireEvent.click(box('Grid'));
    expect(reset('Grid')).not.toBeNull();
    fireEvent.click(box('Grid'));
    expect(reset('Grid')).toBeNull();
  });

  it('leaves focus on the checkbox when its reset takes itself away', async () => {
    renderWithIcons(<Form />);
    fireEvent.click(box('Framed'));
    act(() => reset('Framed')!.focus());
    fireEvent.click(reset('Framed')!);
    expect(held.framed).toBeUndefined();
    await waitFor(() => expect(box('Framed')).toHaveFocus());
  });
});

it('takes the reset away when an undo puts the default back, moving focus from it to the control', async () => {
  renderWithIcons(<Plain />);
  fireEvent.click(box('Grid'));
  act(() => reset('Grid')!.focus());
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(reset('Grid')).toBeNull();
  await waitFor(() => expect(box('Grid')).toHaveFocus());
});

it('keeps the reset of a leaf that starts auto while it is pinned, at the auto value too, until it is auto again', () => {
  renderWithIcons(<StoreBound />);
  expect(reset('Gap')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pin Gap' }));
  expect(held.gap).toBe(4);
  expect(reset('Gap')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Pin Gap' }));
  expect(reset('Gap')).toBeNull();
});
