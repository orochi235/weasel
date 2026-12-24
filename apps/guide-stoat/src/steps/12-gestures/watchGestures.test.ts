// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InputEvent } from '@weasel-js/gestures';
import { watchGestures } from './watchGestures';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

function watch() {
  const canvas = document.body.appendChild(document.createElement('div'));
  const sidebar = document.body.appendChild(document.createElement('aside'));
  const events: InputEvent[] = [];
  const stop = watchGestures(canvas, (x, y) => ({ x, y }), (event) => events.push(event));
  const pointer = (type: string, target: HTMLElement, pointerId: number, clientX: number, pointerType = 'touch', button = 0) => {
    const event = new MouseEvent(type, { clientX, button });
    Object.defineProperties(event, { pointerId: { value: pointerId }, pointerType: { value: pointerType } });
    target.dispatchEvent(event);
  };
  /** A native `contextmenu`, naming the pointer it is for as a `PointerEvent` does, or naming none as a `MouseEvent`. */
  const menu = (names?: { pointerId: number; pointerType: string }) => {
    const event = new MouseEvent('contextmenu', { clientX: 5, shiftKey: true, cancelable: true });
    if (names) Object.defineProperties(event, { pointerId: { value: names.pointerId }, pointerType: { value: names.pointerType } });
    canvas.dispatchEvent(event);
    return event;
  };
  const kinds = () => events.map((event) => event.kind);
  return { canvas, sidebar, events, stop, pointer, menu, kinds };
}

describe('Stoat gesture watch', () => {
  it('counts multitouch movement samples and omits the terminal event', () => {
    const { canvas, events, stop, pointer } = watch();
    try {
      pointer('pointerdown', canvas, 1, 0);
      pointer('pointerdown', canvas, 2, 20);
      pointer('pointermove', canvas, 2, 40);
      pointer('pointermove', canvas, 2, 60);
      pointer('pointerup', canvas, 2, 60);
      expect(events.filter((event) => event.kind === 'multitouch').map((event) => event.spread)).toEqual([20, 40, 60]);
    } finally {
      stop();
    }
  });

  it.each(['pointerup', 'pointercancel'])('forgets a press ended outside by %s', (end) => {
    const { canvas, sidebar, events, stop, pointer } = watch();
    try {
      pointer('pointerdown', canvas, 1, 0, 'mouse');
      pointer(end, sidebar, 1, 0, 'mouse');
      pointer('pointermove', canvas, 1, 100, 'mouse');
      expect(events.some((event) => event.kind === 'pointerdown' && event.stage !== 'press')).toBe(false);
    } finally {
      stop();
    }
  });

  const MOUSE = { pointerId: 1, pointerType: 'mouse' };
  const KEYBOARD = { pointerId: -1, pointerType: '' };

  it.each([['naming no pointer', KEYBOARD], ['from a browser that does not say', undefined]])(
    'logs the keyboard\'s context menu, %s, and leaves the event alone', (_, names) => {
      const { events, stop, menu } = watch();
      try {
        const event = menu(names);
        expect(events).toMatchObject([{ kind: 'contextmenu', x: 5, clientX: 5, shiftKey: true }]);
        expect(event.defaultPrevented).toBe(false);
      } finally {
        stop();
      }
    },
  );

  it.each([
    ['held', 'naming the mouse', MOUSE], ['held', 'not saying', undefined],
    ['released', 'naming the mouse', MOUSE], ['released', 'not saying', undefined],
  ] as const)('logs a right-click once, its native menu raised with the button %s, %s', (when, _, names) => {
    const { canvas, stop, pointer, menu, kinds } = watch();
    try {
      pointer('pointerdown', canvas, 1, 0, 'mouse', 2);
      if (when === 'held') menu(names);
      pointer('pointerup', canvas, 1, 0, 'mouse', 2);
      if (when === 'released') menu(names);
      expect(kinds().filter((kind) => kind === 'contextmenu')).toHaveLength(1);
      // The next keyboard menu is its own.
      menu(KEYBOARD);
      expect(kinds().filter((kind) => kind === 'contextmenu')).toHaveLength(2);
    } finally {
      stop();
    }
  });

  it.each([['during', MOUSE], ['during', undefined], ['after', MOUSE], ['after', undefined]] as const)(
    'logs no menu for a secondary drag whose native one comes %s it', (when, names) => {
      const { canvas, stop, pointer, menu, kinds } = watch();
      try {
        pointer('pointerdown', canvas, 1, 0, 'mouse', 2);
        if (when === 'during') menu(names);
        pointer('pointermove', canvas, 1, 100, 'mouse', 2);
        pointer('pointerup', canvas, 1, 100, 'mouse', 2);
        if (when === 'after') menu(names);
        expect(kinds()).not.toContain('contextmenu');
      } finally {
        stop();
      }
    },
  );

  it('logs a touch hold once when the browser reports the same hold', () => {
    vi.useFakeTimers();
    const { canvas, stop, pointer, menu, kinds } = watch();
    try {
      pointer('pointerdown', canvas, 1, 0);
      menu({ pointerId: 1, pointerType: 'touch' });
      vi.advanceTimersByTime(1000);
      expect(kinds().filter((kind) => kind === 'longpress' || kind === 'contextmenu')).toEqual(['longpress', 'contextmenu']);
    } finally {
      stop();
    }
  });

  it('forgets a hold when the window loses focus', () => {
    vi.useFakeTimers();
    const { canvas, stop, pointer, kinds } = watch();
    try {
      pointer('pointerdown', canvas, 1, 0);
      window.dispatchEvent(new Event('blur'));
      vi.advanceTimersByTime(1000);
      pointer('pointermove', canvas, 1, 100);
      expect(kinds()).toEqual(['pointerdown']);
      pointer('pointerdown', canvas, 2, 0);
      vi.advanceTimersByTime(1000);
      expect(kinds()).toEqual(['pointerdown', 'pointerdown', 'longpress', 'contextmenu']);
    } finally {
      stop();
    }
  });
});
