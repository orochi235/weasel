import { afterEach, expect, it, vi } from 'vitest';
import { holdSurface } from '../dispatchCore';
import { releasedOver } from './pointerHit';
import { pointerPresence } from './pointerPresence';

const elementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');

afterEach(() => {
  document.body.replaceChildren();
  if (elementFromPoint) Object.defineProperty(document, 'elementFromPoint', elementFromPoint);
  else Reflect.deleteProperty(document, 'elementFromPoint');
});

function surfaces() {
  const outer = document.body.appendChild(document.createElement('div'));
  const inner = outer.appendChild(document.createElement('div'));
  const hit = vi.fn((): HTMLElement => outer);
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
  return { outer, inner, hit };
}

function send(target: Element, type: string, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', ...init });
  target.dispatchEvent(event);
  return event;
}

it('updates a stationary pointer when a nested surface registers and releases', () => {
  const { outer, inner, hit } = surfaces();
  const presence = pointerPresence(outer);
  const seen = vi.fn();
  const off = presence.follow(false, seen);
  try {
    send(outer, 'pointerover', { clientX: 5 });
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ clientX: 5 }));
    hit.mockReturnValue(inner);
    const release = holdSurface(inner, {});
    try {
      expect(seen).toHaveBeenLastCalledWith(undefined);
    } finally {
      release();
    }
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ clientX: 5 }));
  } finally {
    off();
    presence.dispose();
  }
});

it('uses the physical hit for keys and release when capture targets the outer surface', () => {
  const { outer, inner, hit } = surfaces();
  const release = holdSurface(inner, {});
  outer.hasPointerCapture = () => true;
  const presence = pointerPresence(outer);
  const seen = vi.fn();
  const off = presence.follow(false, seen);
  try {
    hit.mockReturnValue(inner);
    send(outer, 'pointermove', { clientX: 5 });
    expect(hit).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
    expect(hit).toHaveBeenCalledOnce();
    expect(seen).toHaveBeenLastCalledWith(undefined);

    const over: boolean[] = [];
    outer.addEventListener('pointerup', (event) => {
      over.push(releasedOver(outer, event), releasedOver(outer, event, true));
    }, { once: true });
    send(outer, 'pointerup', { clientX: 5 });
    expect(over).toEqual([false, true]);
  } finally {
    off();
    presence.dispose();
    release();
  }
});

it('uses current modifiers when a touch release leaves a resting mouse over the surface', () => {
  const { outer } = surfaces();
  const presence = pointerPresence(outer);
  const seen = vi.fn();
  const off = presence.follow(false, seen);
  try {
    send(outer, 'pointerover', { clientX: 5 });
    send(outer, 'pointermove', { pointerId: 2, pointerType: 'touch', clientX: 10 });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    send(outer, 'pointerup', { pointerId: 2, pointerType: 'touch', shiftKey: true });
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ pointerId: 1, clientX: 5, shiftKey: true }));
  } finally {
    off();
    presence.dispose();
  }
});
