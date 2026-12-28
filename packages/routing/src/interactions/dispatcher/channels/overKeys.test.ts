import { describe, expect, it, vi } from 'vitest';
import type { SavedRoute } from '../dispatchCore';
import type { Dispatcher } from '../dispatcherApi';
import type { InputEvent } from '../matcher';
import type { OngoingHandle } from '../../actions/invoker';
import { followPointer, type HeldKey } from './overKeys';

function withSavedRoutes<T extends {
  dispatcherNow(): Dispatcher;
  routedView(): string | null;
  setRoutedView(view: string | null): unknown;
}>(core: T) {
  return {
    ...core,
    saveRoute: () => ({ id: core.routedView(), dispatcher: core.dispatcherNow() }),
    restoreRoute: (route: SavedRoute) => {
      core.setRoutedView(route.id);
      return true;
    },
  };
}

function setup(inFlight: ReadonlyMap<string, OngoingHandle>) {
  const on = { inFlight: () => inFlight } as unknown as Dispatcher;
  const dispatch = vi.fn((): 'handled' | 'unhandled' => 'handled');
  const core = {
    dispatch, dispatcherNow: () => on, routeAt: () => {}, routedView: () => null, setRoutedView: () => {},
  };
  const down = new Map([['Space', { key: ' ', code: 'Space', withCmd: false }]]);
  const held = new Map<string, HeldKey>([['Space', { key: ' ', code: 'Space', withCmd: false, on, view: null }]]);
  const { arrive } = followPointer(withSavedRoutes(core), down, held);
  arrive(new PointerEvent('pointerenter'));
  return dispatch;
}

describe('followPointer', () => {
  it('presses a held key again once something other than its keyup ended its gesture', () => {
    expect(setup(new Map())).toHaveBeenCalledTimes(1);
  });

  it('leaves a held key whose gesture is still in flight', () => {
    expect(setup(new Map([['key-held-Space', {}]]))).not.toHaveBeenCalled();
  });

  it('drops a held key whose gesture something else ended when the pointer leaves', () => {
    const on = { inFlight: () => new Map() } as unknown as Dispatcher;
    const dispatch = vi.fn((): 'handled' | 'unhandled' => 'unhandled');
    const core = { dispatch, dispatcherNow: () => on, routeAt: () => {}, routedView: () => null, setRoutedView: () => {} };
    const held = new Map<string, HeldKey>([['Space', { key: ' ', code: 'Space', withCmd: false, on, view: null }]]);
    followPointer(withSavedRoutes(core), new Map(), held).leave();
    expect(held.size).toBe(0);
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('followPointer.arrive', () => {
  it('presses a key that went down in a text field with field reach, for bindings declaring inFields alone', () => {
    const on = { inFlight: () => new Map() } as unknown as Dispatcher;
    const dispatch = vi.fn((): 'handled' | 'unhandled' => 'unhandled');
    const core = { dispatch, dispatcherNow: () => on, routeAt: () => {}, routedView: () => null, setRoutedView: () => {} };
    const down = new Map([['F2', { key: 'F2', code: 'F2', withCmd: false, field: true }]]);
    followPointer(withSavedRoutes(core), down, new Map()).arrive(new PointerEvent('pointerenter'));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ key: 'F2' }), on, { held: false, over: true, field: true });
  });
});

describe('followPointer.arrive for a key AltGr typed', () => {
  it('tries the character with no Ctrl or Alt once the chord as reported finds no binding', () => {
    const on = { inFlight: () => new Map() } as unknown as Dispatcher;
    const dispatch = vi.fn((ev: { ctrlKey: boolean }): 'handled' | 'unhandled' => (ev.ctrlKey ? 'unhandled' : 'handled'));
    const core = { dispatch, dispatcherNow: () => on, routeAt: () => {}, routedView: () => null, setRoutedView: () => {} };
    const down = new Map([['KeyQ', { key: '@', code: 'KeyQ', withCmd: false, altGr: true }]]);
    const held = new Map<string, HeldKey>();
    followPointer(withSavedRoutes(core), down, held).arrive(new PointerEvent('pointerenter', { ctrlKey: true, altKey: true }));
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ key: '@', ctrlKey: false, altKey: false }), on, { held: false, over: true });
    expect(held.has('KeyQ')).toBe(true);
  });
});

it('tries an unclaimed down key when entering a different view', () => {
  const on = { inFlight: () => new Map() } as unknown as Dispatcher;
  let view: string | null = null;
  const dispatch = vi.fn((): 'handled' | 'unhandled' => view === 'right' ? 'handled' : 'unhandled');
  const core = {
    dispatch, dispatcherNow: () => on,
    routeAt: (_id: null, x: number) => { view = x > 0 ? 'right' : 'left'; },
    routedView: () => view, setRoutedView: (next: string | null) => { view = next; },
  };
  const down = new Map([['Space', { key: ' ', code: 'Space', withCmd: false }]]);
  const held = new Map<string, HeldKey>();
  const pointer = followPointer(withSavedRoutes(core), down, held);
  pointer.arrive(new PointerEvent('pointerenter'));
  pointer.cross(new PointerEvent('pointermove'));
  expect(dispatch).toHaveBeenCalledOnce();
  pointer.cross(new PointerEvent('pointermove', { clientX: 10 }));
  expect(held.get('Space')?.view).toBe('right');
});

it('tries a declined key once per view entered, though a key-owned gesture from another view stays held', () => {
  const on = { inFlight: () => new Map([['key-held-KeyA', {}]]) } as unknown as Dispatcher;
  let view: string | null = 'left';
  const presses = vi.fn();
  const core = {
    dispatch: (ev: InputEvent): 'handled' | 'unhandled' => {
      if (ev.kind === 'keyHeld' && ev.phase === 'down') presses(ev.key);
      return 'unhandled';
    },
    dispatcherNow: () => on,
    routeAt: (_id: number | null, x: number) => { view = x > 0 ? 'right' : 'left'; },
    routedView: () => view, setRoutedView: (next: string | null) => { view = next; },
  };
  const a = { key: 'a', code: 'KeyA', withCmd: false };
  const down = new Map([['KeyA', a], ['KeyB', { key: 'b', code: 'KeyB', withCmd: false }]]);
  const held = new Map<string, HeldKey>([['KeyA', { ...a, on, view: 'left' }]]);
  const pointer = followPointer(withSavedRoutes(core), down, held);
  for (const clientX of [10, 11, 12]) pointer.cross(new PointerEvent('pointermove', { clientX }));
  expect(presses.mock.calls).toEqual([['b']]);
  expect(held.has('KeyA')).toBe(true);
});
