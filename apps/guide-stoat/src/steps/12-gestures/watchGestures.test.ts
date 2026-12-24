// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { InputEvent } from '@weasel-js/gestures';
import { watchGestures } from './watchGestures';

afterEach(() => document.body.replaceChildren());

function watch() {
  const canvas = document.body.appendChild(document.createElement('div'));
  const sidebar = document.body.appendChild(document.createElement('aside'));
  const events: InputEvent[] = [];
  const stop = watchGestures(canvas, (x, y) => ({ x, y }), (event) => events.push(event));
  const pointer = (type: string, target: HTMLElement, pointerId: number, clientX: number, pointerType = 'touch') => {
    const event = new MouseEvent(type, { clientX });
    Object.defineProperties(event, { pointerId: { value: pointerId }, pointerType: { value: pointerType } });
    target.dispatchEvent(event);
  };
  return { canvas, sidebar, events, stop, pointer };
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
});
