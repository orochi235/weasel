import { afterEach, describe, expect, it } from 'vitest';
import { replayRecording } from './replay';
import type { Recording } from './recorder';

const recording = (events: Recording['events']): Recording => ({
  version: 1, startedAt: new Date().toISOString(), viewport: { width: 800, height: 600 }, scene: null, events,
});

/** A canvas, and a log of every event of `types` the page hears below the window: what the dispatcher would hear. */
function page(types: string[]) {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const heard: string[] = [];
  const log = (e: Event) => heard.push(`${e.type}${(e as PointerEvent).pointerId ? `:${(e as PointerEvent).pointerId}` : ''}${e.target === canvas ? '@canvas' : ''}`);
  for (const type of types) document.addEventListener(type, log, true);
  return {
    canvas, heard,
    done: () => { for (const type of types) document.removeEventListener(type, log, true); },
  };
}

/** A press held from 0 to `ms`, recorded on pointer 7, which leaves time to send live input in the middle. */
const holding = (ms: number): Recording['events'] => [
  { type: 'pointerdown', t: 0, clientX: 5, clientY: 5, buttons: 1, pointerId: 7, target: 'canvas' },
  { type: 'pointerup', t: ms, clientX: 5, clientY: 5, buttons: 0, pointerId: 7, target: 'canvas' },
];

const live = {
  press: (on: EventTarget, pointerId = 1) => on.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId, buttons: 1 })),
  move: (on: EventTarget, pointerId: number) => on.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId })),
  wheel: (on: EventTarget) => on.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 10 })),
  key: (on: EventTarget, key: string) => on.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })),
};

/** Resolves once `onEvent` has seen the replay's first event. */
const firstEvent = () => {
  let seen!: () => void;
  const started = new Promise<void>((resolve) => { seen = resolve; });
  return { started, onEvent: () => seen() };
};

describe('a replay holds live input off its canvas', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('stops a live press, wheel and key aimed at the canvas while it plays, and lets its own events through', async () => {
    const p = page(['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown']);
    const { started, onEvent } = firstEvent();
    const done = replayRecording(recording(holding(80)), { canvas: p.canvas, mode: 'realtime', onEvent });
    await started;
    live.press(p.canvas);
    live.wheel(p.canvas);
    live.key(document.body, 'Delete');
    // A move elsewhere on the page of the pointer the replay holds would reach its drag.
    live.move(document.body, 7);
    await done;
    expect(p.heard).toEqual(['pointerdown:7@canvas', 'pointerup:7@canvas']);
    p.done();
  });

  it('lets through a key a focused control owns, so a Stop button still works from the keyboard, and a paste into a field', async () => {
    const p = page(['keydown', 'paste']);
    const button = document.body.appendChild(document.createElement('button'));
    const field = document.body.appendChild(document.createElement('input'));
    const { started, onEvent } = firstEvent();
    const done = replayRecording(recording(holding(60)), { canvas: p.canvas, mode: 'realtime', onEvent });
    await started;
    button.focus();
    live.key(button, 'Enter');
    field.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    await done;
    expect(p.heard).toEqual(['keydown', 'paste']);
    p.done();
  });

  it('ends a live gesture held as it starts, before the baseline loads', async () => {
    const order: string[] = [];
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const blur = (e: Event) => { if (e.target === window) order.push('blur'); };
    window.addEventListener('blur', blur);
    await replayRecording(recording([]), { canvas, beforeFirstEvent: () => { order.push('baseline'); } });
    window.removeEventListener('blur', blur);
    expect(order).toEqual(['blur', 'baseline']);
  });

  it('lets live input through again once it ends, whether it finished, was stopped, or its baseline threw', async () => {
    const p = page(['pointerdown']);
    await replayRecording(recording(holding(1)), { canvas: p.canvas, mode: 'flush' });
    const stop = new AbortController();
    const stopped = replayRecording(recording(holding(10_000)), { canvas: p.canvas, signal: stop.signal });
    stop.abort();
    await stopped;
    await expect(replayRecording(recording([]), {
      canvas: p.canvas, beforeFirstEvent: () => { throw new Error('no baseline'); },
    })).rejects.toThrow('no baseline');
    p.heard.length = 0;
    live.press(p.canvas);
    expect(p.heard).toEqual(['pointerdown:1@canvas']);
    p.done();
  });
});
