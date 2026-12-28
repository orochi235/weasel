import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createPointerStore, PointerContextProvider, usePointerContext, usePointerPosition, type PointerContextValue } from './PointerContext';

describe('pointer store', () => {
  it('notifies subscribers once per change, and not for an equal value', () => {
    const store = createPointerStore();
    const fn = vi.fn();
    store.subscribe(fn);
    store.set({ world: { x: 1, y: 2 }, viewId: null });
    store.set({ world: { x: 1, y: 2 }, viewId: null });
    expect(fn).toHaveBeenCalledTimes(1);
    store.set({ world: { x: 1, y: 2 }, viewId: 'mini' });
    store.set(null);
    store.set(null);
    expect(fn).toHaveBeenCalledTimes(3);
    expect(store.getVersion()).toBe(3);
  });

  it('notifies for a position its publisher moved in place', () => {
    const store = createPointerStore();
    const fn = vi.fn();
    store.subscribe(fn);
    const pos = { world: { x: 1, y: 2 }, viewId: null };
    store.set(pos);
    pos.world.x = 5;
    store.set(pos);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(store.get()?.world.x).toBe(5);
  });

  it('hands out a snapshot typed readonly, so an edit goes through set', () => {
    const store = createPointerStore();
    store.set({ world: { x: 1, y: 2 }, viewId: null });
    const read = store.get()!;
    const edit = () => {
      // @ts-expect-error a read is the store's snapshot, not the caller's to change
      read.world.x = 9;
      // @ts-expect-error likewise its view
      read.viewId = 'v';
    };
    expect(edit).toBeTypeOf('function');
  });

  it('notifies for an adjusted copy of what it handed out', () => {
    const store = createPointerStore();
    const fn = vi.fn();
    store.subscribe(fn);
    store.set({ world: { x: 1, y: 2 }, viewId: null });
    const read = store.get()!;
    store.set({ ...read, world: { ...read.world, x: 5 } });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(store.get()?.world.x).toBe(5);
    expect(store.getVersion()).toBe(2);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createPointerStore();
    const fn = vi.fn();
    const off = store.subscribe(fn);
    off();
    store.set({ world: { x: 0, y: 0 }, viewId: null });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('usePointerPosition', () => {
  it('re-renders with each published position', () => {
    let store: PointerContextValue | null = null;
    const seen: unknown[] = [];
    function Probe() {
      store = usePointerContext();
      seen.push(usePointerPosition());
      return null;
    }
    render(<PointerContextProvider><Probe /></PointerContextProvider>);
    act(() => store!.set({ world: { x: 3, y: 4 }, viewId: 'v' }));
    expect(seen.at(-1)).toEqual({ world: { x: 3, y: 4 }, viewId: 'v' });
  });

  it('answers null outside a provider', () => {
    let pos: unknown = 'unset';
    function Probe() { pos = usePointerPosition(); return null; }
    render(<Probe />);
    expect(pos).toBeNull();
  });
});

it('reads and subscribes to a supplied pointer store with its receiver', () => {
  const backing = createPointerStore();
  const store = {
    ...backing,
    backing,
    get() { return this.backing.get(); },
    subscribe(listener: () => void) { return this.backing.subscribe(listener); },
  };
  function Probe() { return <output>{usePointerPosition()?.world.x}</output>; }
  const { getByText } = render(<PointerContextProvider store={store}><Probe /></PointerContextProvider>);
  act(() => store.set({ world: { x: 5, y: 2 }, viewId: null }));
  expect(getByText('5')).toBeTruthy();
});
