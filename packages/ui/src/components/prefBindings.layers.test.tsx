import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { openPrefsSync, pref } from '@weasel-js/prefs';
import { usePrefChoice, usePrefToggle } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { Checkbox } from './Checkbox';
import { CycleButton } from './CycleButton';
import { RadioGroup, Radio } from './RadioGroup';
import { SegmentedBar } from './Segmented';
import { Switch } from './Switch';

const VIEW = pref.group('Dashboard', {
  collapse: pref.boolean('Collapse resolved passes', false),
  order: pref.enum('Order the shelf by', 'batch', ['batch', 'status']),
});
const ORDERS = [{ value: 'batch', label: 'Batch' }, { value: 'status', label: 'Status' }] as const;
const layered = () => openPrefsSync(VIEW, {
  layers: [
    { name: 'project', label: 'Project', canLock: true, storage: createMemoryAdapter() },
    { name: 'user', label: 'User', storage: createMemoryAdapter() },
  ],
  writes: 'user',
});

function Controls({ store }: { store: ReturnType<typeof layered> }) {
  const collapse = usePrefToggle(store, 'collapse');
  const order = usePrefChoice(store, 'order');
  return (
    <>
      <Checkbox {...collapse}>Collapse</Checkbox>
      <Switch {...collapse}>Collapse</Switch>
      <SegmentedBar aria-label="Order" items={ORDERS} {...order} />
      <RadioGroup aria-label="Order" {...order}>
        <Radio value="batch">Batch</Radio>
        <Radio value="status">Status</Radio>
      </RadioGroup>
      <CycleButton aria-label="Cycle order" options={ORDERS.map((o) => ({ ...o, icon: <svg /> }))} {...order} />
    </>
  );
}

const controls = () => [screen.getByRole('checkbox'), screen.getByRole('switch'), ...screen.getAllByRole('radio'), screen.getByRole('button')];
const isOff = (el: HTMLElement): boolean => el.matches(':disabled') || el.closest('[aria-disabled="true"]') !== null;

describe('a leaf a layer locks', () => {
  it('disables every control bound to it, and an unlock gives them back', () => {
    const store = layered();
    render(<Controls store={store} />);
    expect(controls().map(isOff)).toEqual(controls().map(() => false));
    act(() => { store.lock('', { layer: 'project' }); });
    expect(controls().map(isOff)).toEqual(controls().map(() => true));
    fireEvent.click(screen.getByRole('checkbox'));
    expect(store.get('collapse')).toBe(false);
    act(() => { store.unlock('', { layer: 'project' }); });
    expect(controls().map(isOff)).toEqual(controls().map(() => false));
  });

  it('says nothing of it where the leaf takes a write, in a store of one layer or several', () => {
    const lone = openPrefsSync(VIEW, { storage: createMemoryAdapter(), prefix: '' });
    const store = layered();
    const { result } = renderHook(() => [usePrefToggle(lone, 'collapse'), usePrefChoice(lone, 'order'), usePrefToggle(store, 'collapse'), usePrefChoice(store, 'order')]);
    const told = () => result.current.map((bound) => ('disabled' in bound ? bound.disabled : 'nothing'));
    expect(told()).toEqual(['nothing', 'nothing', 'nothing', 'nothing']);
    act(() => { store.lock('', { layer: 'project' }); });
    expect(told()).toEqual(['nothing', 'nothing', true, true]);
  });
});
