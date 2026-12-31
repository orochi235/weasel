import { fireEvent, screen } from '@testing-library/react';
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
    view: {
      name: 'View',
      resettable: true,
      children: {
        size: { kind: 'number', name: 'Size', description: '', default: 10, min: 0, max: 100, auto: { value: 40 } },
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, min: 0, max: 100, auto: { on: true } },
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true, control: 'switch' },
      },
    },
  },
} satisfies PrefGroup;

function StoreBound() {
  const [store] = useState(() => openPrefsSync(SCHEMA, { storage: createMemoryAdapter(new Map()), prefix: 't.' }));
  const { form } = usePrefsState(store);
  return <PrefsForm {...form} layout="list" />;
}

/** A form over plain values, with no auto state and no `onReset`: it resets through `onChange`. */
function Plain() {
  const [values, setValues] = useState<Record<string, unknown>>({ view: { size: 10, gap: 4, grid: true } });
  return (
    <PrefsForm schema={SCHEMA} layout="list" values={values}
      onChange={(path, value) => setValues((v) => ({ view: { ...(v.view as object), [path.split('.')[1]!]: value } }))} />
  );
}

const pinned = (name: string) => screen.getByRole('button', { name: `Pin ${name}` }).getAttribute('aria-pressed') === 'true';
const reset = (name: string) => screen.queryByRole('button', { name: `Reset ${name}` });

describe('PrefsForm resets, bound to a store', () => {
  it('offers a row reset only while the leaf differs from what a reset makes it', () => {
    renderWithIcons(<StoreBound />);
    expect(pinned('Gap')).toBe(false);
    expect(reset('Size')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pin Size' }));
    expect(pinned('Size')).toBe(false);
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveValue('40');
    fireEvent.click(reset('Size')!);
    expect(pinned('Size')).toBe(true);
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveValue('10');
  });

  it('puts a leaf that starts auto back to auto, and a group back whole', () => {
    renderWithIcons(<StoreBound />);
    expect(reset('View')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Pin Gap' }));
    expect(pinned('Gap')).toBe(true);
    fireEvent.click(reset('Gap')!);
    expect(pinned('Gap')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Pin Gap' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Grid' }));
    fireEvent.click(reset('View')!);
    expect(pinned('Gap')).toBe(false);
    expect(screen.getByRole('switch', { name: 'Grid' })).toBeChecked();
    expect(reset('View')).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('PrefsForm resets, bound to a store with scoped values', () => {
  const SCOPED = {
    name: 'Settings',
    children: {
      mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] },
      size: { kind: 'number', name: 'Size', description: '', default: 4, min: 0, max: 100, scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { dark: 4, light: 8 } } },
    },
  } satisfies PrefGroup;

  function Scoped({ store }: { store: ReturnType<typeof openPrefsSync<typeof SCOPED>> }) {
    return <PrefsForm {...usePrefsState(store).form} layout="list" />;
  }

  it('offers and makes a reset for an override in a mode not shown', () => {
    const store = openPrefsSync(SCOPED, { storage: createMemoryAdapter(new Map()), prefix: 't.' });
    store.set('size', 9, { at: { mode: 'light' } });
    renderWithIcons(<Scoped store={store} />);
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveValue('4');
    fireEvent.click(reset('Size')!);
    expect(store.get('size', { at: { mode: 'light' } })).toBe(8);
    expect(reset('Size')).toBeNull();
  });
});

describe('PrefsForm resets over plain values', () => {
  it('writes what a leaf reads after a reset through `onChange`', () => {
    renderWithIcons(<Plain />);
    fireEvent.click(screen.getByRole('switch', { name: 'Grid' }));
    expect(reset('Grid')).not.toBeNull();
    fireEvent.click(reset('Grid')!);
    expect(screen.getByRole('switch', { name: 'Grid' })).toBeChecked();
    expect(reset('Grid')).toBeNull();
  });

  it('offers a reset for a mixed leaf, whatever value it holds', () => {
    renderWithIcons(
      <PrefsForm schema={SCHEMA} layout="list" values={{ view: { size: 10, gap: 4, grid: true } }}
        mixed={new Set(['view.grid'])} onChange={() => {}} />,
    );
    expect(reset('Grid')).not.toBeNull();
  });

  it('leaves a leaf its `enableIf` disables out of a group\'s reset', () => {
    const writes: Array<[string, unknown]> = [];
    renderWithIcons(
      <PrefsForm schema={SCHEMA} layout="list" values={{ view: { size: 30, gap: 4, grid: false } }}
        disabledPaths={new Set(['view.size'])} onChange={(path, value) => writes.push([path, value])} />,
    );
    fireEvent.click(reset('View')!);
    expect(writes).toEqual([['view.grid', true]]);
  });
});
