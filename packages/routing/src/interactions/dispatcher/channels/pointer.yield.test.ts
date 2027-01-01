/** A press this surface gives up to an item inside it that took it on a move: the item's session owns its end. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KitSettingsStore } from '@weasel-js/react';
import { openPointerSession } from '../../pointerSession';
import type { PointerDispatchCore } from '../dispatchCore';
import type { InputEvent } from '../routes/matcher';
import { pointerInput } from './pointer';

afterEach(() => { document.body.replaceChildren(); });

/** A surface with an item in it, its pointer channel pressed by a mouse that the item's own session then takes on a move. */
function pressInput(
  onClick?: (world: { x: number; y: number }, viewId: string | null) => void,
  onDispatch?: (ev: InputEvent) => void,
  onDoubleClick?: typeof onClick,
) {
  const surface = document.body.appendChild(document.createElement('div'));
  surface.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
  const item = surface.appendChild(document.createElement('div'));
  const routeRelease = vi.fn();
  let viewId: string | null = null;
  const setViewId = (id: string | null) => { viewId = id; };
  const core = {
    canvas: surface,
    routeAt: () => {}, routeDown: () => {}, routeRelease, routedView: () => null, setRoutedView: () => {},
    saveRoute: () => ({ id: viewId }), restoreRoute: () => true,
    toWorld: (x: number, y: number) => ({ x, y }), toViewLocal: (x: number, y: number) => ({ x, y }),
    toCanvasLocal: (x: number, y: number) => ({ x, y }), target: () => ({ id: viewId }),
    dispatch: (ev: InputEvent) => { onDispatch?.(ev); return 'unhandled'; }, dispatcherNow: () => ({ resolveOnly: () => null, inFlight: () => new Map() }),
    ctxNow: () => ({}), disposed: () => false, keymaps: () => undefined,
  } as unknown as PointerDispatchCore;
  const released = vi.fn();
  const input = pointerInput(core, {
    longPress: () => undefined, kitSettings: () => ({ get: () => undefined }) as unknown as KitSettingsStore,
    onClick: () => onClick, onDoubleClick: () => onDoubleClick, clicks: { last: null },
    hover: { pressed: () => {}, moved: () => {}, released, canceled: () => {}, onLeave: () => {} },
    controls: () => 'leave', presses: () => 'all', secondaryDrags: false,
  });
  const down = new PointerEvent('pointerdown', { pointerId: 7, button: 0, buttons: 1, pointerType: 'mouse', bubbles: true });
  return { input, released, surface, item, down, routeRelease, setViewId };
}

function yieldedPress() {
  const { input, released, surface, item, down } = pressInput();
  input.onPointerDown(down);
  const itemSession = openPointerSession(item, down, { onMove: () => {}, onEnd: () => {}, onCancel: () => {} }, { capture: false });
  document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, buttons: 1, pointerType: 'mouse', clientX: 40, bubbles: true }));
  itemSession.cancel();
  return { input, released, surface };
}

const ended = (type: string) => new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', bubbles: true });

describe('a press an item inside the surface took on a move', () => {
  it('is let go of by its release on the surface', () => {
    const { input, released, surface } = yieldedPress();
    surface.addEventListener('pointerup', input.onHoverUp);
    surface.dispatchEvent(ended('pointerup'));
    expect(released).toHaveBeenCalledOnce();
  });

  it('is let go of by a cancel on the surface, which no release follows', () => {
    const { input, released, surface } = yieldedPress();
    surface.addEventListener('pointerup', input.onHoverUp);
    input.onHoverCancel(ended('pointercancel'));
    surface.dispatchEvent(ended('pointerup'));
    expect(released).not.toHaveBeenCalled();
  });
});

it('forgets a yielded pointer released outside the surface', () => {
  const { input, released, surface } = yieldedPress();
  document.addEventListener('pointerup', input.onHoverUp, true);
  try {
    document.body.dispatchEvent(ended('pointerup'));
    released.mockClear();
    surface.dispatchEvent(ended('pointerup'));
    expect(released).not.toHaveBeenCalled();
  } finally {
    document.removeEventListener('pointerup', input.onHoverUp, true);
  }
});

it('tells both click observers which view supplied the point even if dispatch changes the target', () => {
  const click = vi.fn();
  const doubleClick = vi.fn();
  const { input, surface, setViewId } = pressInput(click, (ev) => {
    if (ev.kind === 'click') setViewId('other');
  }, doubleClick);
  surface.addEventListener('pointerdown', input.onPointerDown);
  for (let i = 0; i < 2; i++) {
    setViewId('inset');
    surface.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, button: 0, buttons: 1, pointerType: 'mouse', bubbles: true }));
    surface.dispatchEvent(ended('pointerup'));
  }
  expect(click.mock.calls.map(([, id]) => id)).toEqual(['inset', 'inset']);
  expect(doubleClick).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0 }, 'inset');
  input.dispose();
});

it('releases hover and the view pin when a click observer throws', () => {
  const failure = new Error('click failed');
  const { input, down, routeRelease, released } = pressInput(() => { throw failure; });
  const listeners = vi.spyOn(document, 'addEventListener');
  try {
    input.onPointerDown(down);
    const up = listeners.mock.calls.find(([type]) => type === 'pointerup')?.[1] as EventListener;
    expect(() => up(ended('pointerup'))).toThrow(failure);
    expect(routeRelease).toHaveBeenCalledWith(7);
    expect(released).toHaveBeenCalledOnce();
  } finally {
    listeners.mockRestore();
    input.dispose();
  }
});

describe('held pointers canceled by an action one of their repeated moves runs', () => {
  it.each(['modifiersChanged', 'repeatHeld'] as const)('are neither moved nor held after %s', (how) => {
    let cancel = false;
    const moved: number[] = [];
    const { input, surface } = pressInput(undefined, (ev) => {
      if (!cancel || ev.kind !== 'pointermove') return;
      moved.push(ev.pointerId ?? -1);
      input.cancelHeld();
    });
    surface.addEventListener('pointerdown', input.onPointerDown);
    for (const pointerId of [1, 2]) {
      surface.dispatchEvent(new PointerEvent('pointerdown', { pointerId, button: 0, buttons: 1, pointerType: 'mouse', bubbles: true }));
    }
    cancel = true;
    if (how === 'repeatHeld') input.repeatHeld();
    else input.modifiersChanged(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    expect(moved).toEqual([1]);
    expect(input.heldAt()).toBeNull();
    input.dispose();
  });
});

it.each(['modifiersChanged', 'repeatHeld'] as const)('yields to a descendant before %s replays a move', (how) => {
  const dispatch = vi.fn();
  const { input, item, down } = pressInput(undefined, dispatch);
  input.onPointerDown(down);
  document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, buttons: 1, pointerType: 'mouse', clientX: 40 }));
  const session = openPointerSession(item, down, { onMove: () => {}, onEnd: () => {}, onCancel: () => {} }, { capture: false });
  dispatch.mockClear();
  try {
    if (how === 'repeatHeld') input.repeatHeld();
    else input.modifiersChanged(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    expect(dispatch.mock.calls.map(([event]) => event.kind)).toEqual(['pointercancel']);
    expect(input.heldAt()).toBeNull();
  } finally {
    session.cancel();
    input.dispose();
  }
});
