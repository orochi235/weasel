import { describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { openPrefsSync, pref } from '@weasel-js/prefs';
import { usePrefChoice, usePrefsStore, usePrefToggle } from '@weasel-js/prefs/react';
import { createMemoryAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { Checkbox } from './Checkbox';
import { CycleButton } from './CycleButton';
import { RadioGroup, Radio } from './RadioGroup';
import { SegmentedBar } from './Segmented';
import { Switch } from './Switch';

const VIEW = pref.group('Dashboard', {
  view: pref.group('View', {
    collapse: pref.boolean('Collapse resolved passes', false),
    order: pref.enum('Order the shelf by', 'batch', ['batch', 'status']),
  }),
});

const ORDERS = [{ value: 'batch', label: 'Batch' }, { value: 'status', label: 'Status' }] as const;

function View({ storage }: { storage: SyncStorageAdapter }) {
  const store = usePrefsStore(VIEW, { storage, prefix: 'dash.' });
  return (
    <>
      <Checkbox {...usePrefToggle(store, 'view.collapse')}>Collapse</Checkbox>
      <SegmentedBar aria-label="Order" items={ORDERS} {...usePrefChoice(store, 'view.order')} />
    </>
  );
}

/** Unmount, as a reload does, and draw the view again over the same storage. */
async function reload(storage: SyncStorageAdapter): Promise<void> {
  cleanup();
  await Promise.resolve();
  render(<View storage={storage} />);
}

describe('usePrefToggle and usePrefChoice', () => {
  it('keep a toggle and a pick-one control as they were set across a reload', async () => {
    const storage = createMemoryAdapter();
    render(<View storage={storage} />);
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(false);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('radio', { name: 'Status' }));
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);

    await reload(storage);
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    expect(screen.getByRole('radio', { name: 'Status' }).getAttribute('aria-checked')).toBe('true');
  });

  it('bind a Switch, a RadioGroup and a CycleButton the same way', () => {
    const store = openPrefsSync(VIEW, { storage: createMemoryAdapter(), prefix: 'dash.' });
    function Controls() {
      const order = usePrefChoice(store, 'view.order');
      return (
        <>
          <Switch {...usePrefToggle(store, 'view.collapse')}>Collapse</Switch>
          <RadioGroup aria-label="Order" {...order}>
            <Radio value="batch">Batch</Radio>
            <Radio value="status">Status</Radio>
          </RadioGroup>
          <CycleButton aria-label="Cycle order" options={ORDERS.map((o) => ({ ...o, icon: <svg /> }))} {...order} />
        </>
      );
    }
    render(<Controls />);
    fireEvent.click(screen.getByRole('switch'));
    expect(store.get('view.collapse')).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Status' }));
    expect(store.get('view.order')).toBe('status');
    fireEvent.click(screen.getByRole('button', { name: /Cycle order/ }));
    expect(store.get('view.order')).toBe('batch');
  });
});

it('keeps an encoded RadioGroup controlled when the stored value has no matching option', () => {
  const schema = pref.group('View', {
    style: pref.enum('Style', 'solid', ['solid', 'dashed'], {
      encoding: {
        read: (stored: unknown) => stored === 'solid' || stored === 'dashed' ? stored : undefined,
        write: (option: 'solid' | 'dashed') => String(option),
      },
    }),
  });
  const store = openPrefsSync(schema, { storage: createMemoryAdapter(), prefix: 'dash.' });
  store.set('style', 'custom');
  function Controls() {
    return (
      <RadioGroup aria-label="Style" {...usePrefChoice(store, 'style')}>
        <Radio value="solid">Solid</Radio>
        <Radio value="dashed">Dashed</Radio>
      </RadioGroup>
    );
  }
  render(<Controls />);
  const solid = screen.getByRole('radio', { name: 'Solid' });
  const dashed = screen.getByRole('radio', { name: 'Dashed' });
  expect(solid).not.toBeChecked();
  expect(dashed).not.toBeChecked();
  fireEvent.click(dashed);
  expect(dashed).toBeChecked();
  expect(store.get('style')).toBe('dashed');
});
