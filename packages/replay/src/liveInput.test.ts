import { afterEach, describe, expect, it } from 'vitest';
import { openPointerSession } from '@weasel-js/routing';
import { replayRecording } from './replay';
import { createInputRecorder, type Recording } from './recorder';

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

  it('round trips both keyboard and pointer context menu identity', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    for (const [pointerId, pointerType] of [[-1, ''], [7, 'pen']] as const) {
      canvas.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, pointerId, pointerType }));
    }
    const captured = recorder.stop();
    expect(captured.events.map((event) => [event.pointerId, event.pointerType])).toEqual([[-1, ''], [7, 'pen']]);
    const seen: unknown[] = [];
    canvas.addEventListener('contextmenu', (event) => {
      const pointer = event as PointerEvent;
      seen.push([pointer instanceof PointerEvent, pointer.pointerId, pointer.pointerType]);
    });
    await replayRecording(captured, { canvas, mode: 'flush' });
    expect(seen).toEqual([[true, -1, ''], [true, expect.any(Number), 'pen']]);
    expect(seen).not.toContainEqual([true, 7, 'pen']);
  });

  it('records keys from the window supplied as its surface', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const win = frame.contentWindow!;
    const canvas = win.document.body.appendChild(win.document.createElement('canvas'));
    const recorder = createInputRecorder({ canvas: () => canvas, surface: () => win });
    recorder.start();
    live.key(canvas, 'a');
    live.key(document.body, 'b');
    expect(recorder.stop().events.filter((event) => event.type === 'keydown').map((event) => event.key)).toEqual(['a']);
  });

  it('holds a pointer click while allowing keyboard activation of a canvas control', async () => {
    const canvas = document.body.appendChild(document.createElement('div'));
    const button = canvas.appendChild(document.createElement('button'));
    const clicks: number[] = [];
    button.addEventListener('click', (event) => clicks.push(event.detail));
    await replayRecording(recording([]), {
      canvas,
      beforeFirstEvent: () => {
        expect(button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))).toBe(false);
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
      },
    });
    expect(clicks).toEqual([0]);
  });

  it('holds canvas input retargeted at a shadow host', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const canvas = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('canvas'));
    await replayRecording(recording([]), {
      canvas,
      beforeFirstEvent: () => {
        expect(canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, composed: true, cancelable: true }))).toBe(false);
      },
    });
  });

  it('leaves keys to a modal outside the canvas and records them inside it', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const dialog = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const button = dialog.appendChild(document.createElement('button'));
    button.focus();
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    live.key(button, 'Escape');
    dialog.appendChild(canvas);
    live.key(button, 'Escape');
    expect(recorder.stop().events.filter((event) => event.type === 'keydown')).toHaveLength(1);
    document.body.append(canvas);
    let heard = false;
    button.addEventListener('keydown', () => { heard = true; });
    await replayRecording(recording([]), { canvas, beforeFirstEvent: () => { live.key(button, 'Escape'); } });
    expect(heard).toBe(true);
  });

  it('lets concurrent replays dispatch keys to their own canvases', async () => {
    const a = document.body.appendChild(document.createElement('canvas'));
    const b = document.body.appendChild(document.createElement('canvas'));
    const heard: string[] = [];
    for (const canvas of [a, b]) canvas.addEventListener('keydown', (event) => heard.push(event.key));
    const key = (value: string) => recording([{ type: 'keydown', key: value, t: 0, target: 'canvas' }]);
    await Promise.all([replayRecording(key('a'), { canvas: a }), replayRecording(key('b'), { canvas: b })]);
    expect(heard.sort()).toEqual(['a', 'b']);
  });

  it('lets a live release reach the page without releasing the replayed press', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    let held: number | undefined;
    let endedAt: EventTarget | null = null;
    canvas.addEventListener('pointerdown', (event) => { held = event.pointerId; });
    const release = (event: PointerEvent) => {
      if (event.pointerId === held) {
        held = undefined;
        endedAt = event.target;
      }
    };
    document.addEventListener('pointerup', release, true);
    try {
      const events = holding(1);
      await replayRecording(recording(events), {
        canvas,
        onEvent: (_, index) => {
          if (index === 1) document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
        },
      });
      expect(endedAt).toBe(canvas);
    } finally {
      document.removeEventListener('pointerup', release, true);
    }
  });

  it('stops a live press, wheel and key aimed at the canvas while it plays, and lets its own events through', async () => {
    const p = page(['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown']);
    const { started, onEvent } = firstEvent();
    const done = replayRecording(recording(holding(80)), { canvas: p.canvas, mode: 'realtime', onEvent });
    await started;
    live.press(p.canvas);
    live.wheel(p.canvas);
    live.key(document.body, 'Delete');
    live.move(document.body, 7);
    await done;
    const id = p.heard[0]?.match(/^pointerdown:(\d+)@canvas$/)?.[1];
    expect(id).toBeDefined();
    expect(p.heard).toEqual([`pointerdown:${id}@canvas`, 'pointermove:7', `pointerup:${id}@canvas`]);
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

  it('ends only the replay canvas’s live pointer sessions before the baseline loads', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const child = canvas.appendChild(document.createElement('div'));
    const other = document.body.appendChild(document.createElement('canvas'));
    const session = (origin: Element, pointerId: number) =>
      openPointerSession(origin, new PointerEvent('pointerdown', { pointerId }), {});
    const own = session(child, 1);
    const unrelated = session(other, 2);
    try {
      await replayRecording(recording([]), {
        canvas,
        beforeFirstEvent: () => {
          expect(own.active).toBe(false);
          expect(unrelated.active).toBe(true);
        },
      });
    } finally {
      own.cancel();
      unrelated.cancel();
    }
  });

  it('keeps a replayed pointer session running through a live window blur', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    let ended = false;
    canvas.addEventListener('pointerdown', (event) => {
      openPointerSession(canvas, event, { onEnd: () => { ended = true; } });
    });
    await replayRecording(recording(holding(1)), {
      canvas,
      onEvent: (_, index) => { if (index === 1) window.dispatchEvent(new Event('blur')); },
    });
    expect(ended).toBe(true);
  });

  it('leaves a modal’s live Escape repeat alone while a replay holds Escape', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const dialog = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const button = dialog.appendChild(document.createElement('button'));
    canvas.addEventListener('pointerdown', (event) => { openPointerSession(canvas, event, {}); });
    let heard = false;
    button.addEventListener('keydown', () => { heard = true; });
    await replayRecording(recording([
      holding(1)[0],
      { type: 'keydown', key: 'Escape', t: 1, target: 'canvas' },
      { type: 'keyup', key: 'Escape', t: 2, target: 'canvas' },
    ]), {
      canvas,
      onEvent: (_, index) => {
        if (index !== 2) return;
        button.focus();
        button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true }));
      },
    });
    expect(heard).toBe(true);
  });

  it('lets a field handle a shortcut during replay', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('textarea'));
    let submitted = false;
    field.addEventListener('keydown', (event) => { submitted = event.ctrlKey && event.key === 'Enter'; });
    await replayRecording(recording([]), {
      canvas,
      beforeFirstEvent: () => {
        field.focus();
        field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', ctrlKey: true }));
      },
    });
    expect(submitted).toBe(true);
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
