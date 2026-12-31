/** `InputRecorder.eventCount` and `subscribe`: a recording counted while it records. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInputRecorder } from './recorder';

let canvas: HTMLCanvasElement;
beforeEach(() => {
  canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
});
afterEach(() => { document.body.innerHTML = ''; });

const fire = (type: string, at = 0): void => {
  canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: at, clientY: at, pointerId: 1, isPrimary: true }));
};

describe('InputRecorder.eventCount', () => {
  it('counts each event as it is recorded, telling a subscriber, and is 0 with none running', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    const seen: [boolean, number][] = [];
    rec.subscribe(() => seen.push([rec.isRecording(), rec.eventCount()]));
    fire('pointerdown');
    expect(rec.eventCount()).toBe(0);
    expect(seen).toEqual([]);

    rec.start({ throttleMs: 0 });
    fire('pointerdown');
    fire('pointermove', 5);
    fire('pointerup', 5);
    expect(rec.eventCount()).toBe(3);
    expect(seen).toEqual([[true, 0], [true, 1], [true, 2], [true, 3]]);

    expect(rec.stop().events).toHaveLength(3);
    expect(rec.eventCount()).toBe(0);
    expect(seen.at(-1)).toEqual([false, 0]);
  });

  it('is not told of a move the profile or the throttle drops', () => {
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => 0 });
    rec.start();
    fire('pointerenter');
    const heard = vi.fn();
    rec.subscribe(heard);
    fire('pointermove', 5);
    expect(heard).not.toHaveBeenCalled();
    expect(rec.eventCount()).toBe(1);
    rec.stop();
  });

  it('stops telling a listener that unsubscribed', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    const heard = vi.fn();
    rec.subscribe(heard)();
    rec.start();
    fire('pointerdown');
    expect(heard).not.toHaveBeenCalled();
  });

  it('takes back a chord a text field kept for itself, once the next event shows no binding took it', () => {
    const field = document.createElement('input');
    document.body.appendChild(field);
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'b', code: 'KeyB', metaKey: true, ctrlKey: true }));
    expect(rec.eventCount()).toBe(1);
    const heard = vi.fn(() => rec.eventCount());
    rec.subscribe(heard);
    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
    expect(heard.mock.results.map((result) => result.value)).toEqual([0]);
    expect(rec.stop().events).toEqual([]);
  });
});
