/** A press this surface gives up to an item inside it that took it on a move: the item's session owns its end. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KitSettingsStore } from '@weasel-js/react';
import { openPointerSession } from '../../pointerSession';
import type { PointerDispatchCore } from '../dispatchCore';
import { pointerInput } from './pointer';

afterEach(() => { document.body.replaceChildren(); });

/** A surface with an item in it, its pointer channel pressed by a mouse that the item's own session then takes on a move. */
function pressInput(onClick?: () => void) {
  const surface = document.body.appendChild(document.createElement('div'));
  surface.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
  const item = surface.appendChild(document.createElement('div'));
  const routeRelease = vi.fn();
  const core = {
    canvas: surface,
    routeAt: () => {}, routeDown: () => {}, routeRelease, routedView: () => null, setRoutedView: () => {},
    toWorld: (x: number, y: number) => ({ x, y }), toViewLocal: (x: number, y: number) => ({ x, y }),
    toCanvasLocal: (x: number, y: number) => ({ x, y }), target: () => ({ id: null }),
    dispatch: () => 'unhandled', dispatcherNow: () => ({ resolveOnly: () => null, inFlight: () => new Map() }),
    ctxNow: () => ({}), disposed: () => false,
  } as unknown as PointerDispatchCore;
  const released = vi.fn();
  const input = pointerInput(core, {
    longPress: () => undefined, kitSettings: () => ({ get: () => undefined }) as unknown as KitSettingsStore,
    onClick: () => onClick, onDoubleClick: () => undefined, clicks: { last: null },
    hover: { moved: () => {}, released, canceled: () => {}, onLeave: () => {} },
    controls: () => 'leave', presses: () => 'all', secondaryDrags: false,
  });
  const down = new PointerEvent('pointerdown', { pointerId: 7, button: 0, buttons: 1, pointerType: 'mouse', bubbles: true });
  return { input, released, surface, item, down, routeRelease };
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

it('releases the view pin when a click observer throws', () => {
  const failure = new Error('click failed');
  const { input, down, routeRelease } = pressInput(() => { throw failure; });
  const listeners = vi.spyOn(document, 'addEventListener');
  try {
    input.onPointerDown(down);
    const up = listeners.mock.calls.find(([type]) => type === 'pointerup')?.[1] as EventListener;
    expect(() => up(ended('pointerup'))).toThrow(failure);
    expect(routeRelease).toHaveBeenCalledWith(7);
  } finally {
    listeners.mockRestore();
    input.dispose();
  }
});
