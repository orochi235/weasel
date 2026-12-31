import { takeEvent } from '@weasel-js/gestures';
import { deserializeRecording, serializeRecording } from './recordingIO';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { replayRecording } from './replay';
import { createInputRecorder, type Recording } from './recorder';

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  document.body.appendChild(c);
  return c;
}

function baseRecording(events: Recording['events']): Recording {
  return {
    version: 1,
    startedAt: new Date().toISOString(),
    viewport: { width: 1000, height: 800 },
    scene: null,
    events,
  };
}

describe('replayRecording', () => {
  let canvas: HTMLCanvasElement;

  beforeEach(() => {
    canvas = makeCanvas();
    // jsdom doesn't implement requestAnimationFrame the same way browsers do
    // — vitest's environment usually polyfills it, but pin a setTimeout
    // fallback if it's missing.
    if (typeof (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame !== 'function') {
      (globalThis as { requestAnimationFrame?: (cb: FrameRequestCallback) => number }).requestAnimationFrame =
        (cb: FrameRequestCallback): number => setTimeout(() => cb(performance.now()), 0) as unknown as number;
    }
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('dispatches pointer/wheel/keyboard events with matching coords + keys', async () => {
    const seen: Array<{ type: string; x?: number; y?: number; key?: string; deltaY?: number }> = [];
    canvas.addEventListener('pointerdown', (e) => {
      const pe = e as PointerEvent;
      seen.push({ type: 'pointerdown', x: pe.clientX, y: pe.clientY });
    });
    canvas.addEventListener('pointerup', (e) => {
      const pe = e as PointerEvent;
      seen.push({ type: 'pointerup', x: pe.clientX, y: pe.clientY });
    });
    canvas.addEventListener('wheel', (e) => {
      const we = e as WheelEvent;
      seen.push({ type: 'wheel', deltaY: we.deltaY });
    });
    document.addEventListener('keydown', (e) => {
      seen.push({ type: 'keydown', key: (e as KeyboardEvent).key });
    });

    const rec = baseRecording([
      { type: 'pointerdown', t: 0, clientX: 11, clientY: 22, target: 'canvas' },
      { type: 'pointerup',   t: 5, clientX: 33, clientY: 44, target: 'canvas' },
      { type: 'wheel',       t: 8, clientX: 0,  clientY: 0,  deltaY: 50, target: 'canvas' },
      { type: 'keydown',     t: 10, key: 'a',    target: 'document' },
    ]);

    await replayRecording(rec, { canvas, mode: 'flush' });

    expect(seen).toEqual([
      { type: 'pointerdown', x: 11, y: 22 },
      { type: 'pointerup',   x: 33, y: 44 },
      { type: 'wheel',       deltaY: 50 },
      { type: 'keydown',     key: 'a' },
    ]);
  });

  it('settles when preparation aborts before returning its pending promise', async () => {
    const controller = new AbortController();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    const play = replayRecording(baseRecording([]), {
      canvas,
      signal: controller.signal,
      beforeFirstEvent: () => {
        controller.abort();
        return pending;
      },
    });
    try {
      const result = await Promise.race([play.then(() => 'finished'), new Promise((resolve) => setTimeout(resolve, 30, 'pending'))]);
      expect(result).toBe('finished');
    } finally {
      finish();
    }
  });

  it('preserves an unheld non-primary touch move', async () => {
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start({ profile: 'full' });
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, pointerType: 'touch', pointerId: 2, isPrimary: false,
    }));
    const seen = vi.fn();
    canvas.addEventListener('pointermove', (event) => seen(event.isPrimary));
    await replayRecording(recorder.stop(), { canvas });
    expect(seen).toHaveBeenCalledWith(false);
  });

  it('records the viewport of the input document', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameCanvas = frame.contentDocument!.createElement('canvas');
    Object.defineProperty(frame.contentWindow, 'innerWidth', { value: 400 });
    Object.defineProperty(frame.contentWindow, 'innerHeight', { value: 300 });
    const recorder = createInputRecorder({ canvas: () => frameCanvas });
    recorder.start();
    expect(recorder.stop().viewport).toEqual({ width: 400, height: 300 });
  });

  it.each([0, 60])('replays canvas-local positions when playback shifts by %i pixels', async (playbackShift) => {
    let left = 20;
    vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => new DOMRect(left, 0));
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    canvas.dispatchEvent(new WheelEvent('wheel', { clientX: left + 10 }));
    left += 60;
    canvas.dispatchEvent(new WheelEvent('wheel', { clientX: left + 10 }));
    const recording = recorder.stop();

    left = 120;
    const positions: number[] = [];
    canvas.addEventListener('wheel', (event) => {
      positions.push(event.clientX - left);
      if (positions.length === 1) left += playbackShift;
    });
    await replayRecording(recording, { canvas });
    expect(positions).toEqual([10, 10]);
  });

  it('replays canvas exits and context menus and resets hover sampling on exit', async () => {
    const recorder = createInputRecorder({ canvas: () => canvas, surface: () => canvas, clock: () => 0 });
    recorder.start({ profile: 'full' });
    const hover = () => new PointerEvent('pointermove', { pointerId: 7, pointerType: 'pen' });
    canvas.dispatchEvent(hover());
    canvas.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 7, pointerType: 'pen' }));
    canvas.dispatchEvent(hover());
    canvas.dispatchEvent(new MouseEvent('contextmenu', { button: 2, clientX: 25, ctrlKey: true }));
    const recording = recorder.stop();
    expect(recording.events.map((event) => event.type)).toEqual(['pointermove', 'pointerleave', 'pointermove', 'contextmenu']);
    const exit = vi.fn();
    const menu = vi.fn();
    canvas.addEventListener('pointerleave', (event) => exit(event.bubbles));
    document.body.addEventListener('contextmenu', (event) => menu(event.button, event.clientX, event.ctrlKey, event.cancelable), { once: true });
    await replayRecording(recording, { canvas });
    expect(exit.mock.calls).toEqual([[false], [false]]);
    expect(menu).toHaveBeenCalledWith(2, 25, true, true);
  });

  it('records off-canvas moves through a missed release and replays the hold ending there', async () => {
    const recorder = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    const move = (target: EventTarget, buttons: number) => target.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerId: 3, buttons }),
    );
    recorder.start({ throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3, buttons: 1 }));
    move(canvas, 1);
    move(document.body, 1);
    move(canvas, 0);
    move(canvas, 0);
    const recording = recorder.stop();
    expect(recording.events.map((event) => event.type)).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointermove']);
    const seen = vi.fn();
    canvas.addEventListener('pointermove', (event) => seen(event.pointerId, event.buttons));
    canvas.addEventListener('pointercancel', () => seen('cancel'));
    await replayRecording(recording, { canvas });
    expect(recording.events[2]?.target).toBe('document');
    const id = seen.mock.calls[0]?.[0];
    expect(id).toEqual(expect.any(Number));
    expect(seen.mock.calls).toEqual([[id, 1], [id, 0]]);
  });

  it.each([true, false])('releases modifier state on blur or replay cleanup (blur=%s)', async (blur) => {
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Shift', code: 'ShiftLeft', shiftKey: true }));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'A', code: 'KeyA', shiftKey: true }));
    if (blur) window.dispatchEvent(new Event('blur'));
    const recording = recorder.stop();
    expect(recording.events.filter((event) => event.type === 'keyup')).toHaveLength(blur ? 2 : 0);
    const seen = vi.fn();
    canvas.addEventListener('keyup', (event) => seen(event.key, event.shiftKey, event.repeat));
    await replayRecording(recording, { canvas });
    expect(seen.mock.calls).toEqual([['Shift', false, false], ['A', false, false]]);
  });

  describe('pacing', () => {
    const events: Recording['events'] = [
      { type: 'pointerdown', t: 0,   clientX: 0, clientY: 0, target: 'canvas' },
      { type: 'pointermove', t: 40,  clientX: 1, clientY: 1, target: 'canvas' },
      { type: 'pointermove', t: 80,  clientX: 2, clientY: 2, target: 'canvas' },
      { type: 'pointerup',   t: 120, clientX: 3, clientY: 3, target: 'canvas' },
    ];
    let seen: string[];

    beforeEach(() => {
      seen = [];
      for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
        canvas.addEventListener(type, () => seen.push(type));
      }
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        queueMicrotask(() => cb(0));
        return 0;
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it('realtime mode waits out the recorded gap before each event', async () => {
      const done = replayRecording(baseRecording(events), { canvas, mode: 'realtime' });
      await vi.advanceTimersByTimeAsync(39);
      expect(seen).toEqual(['pointerdown']);
      await vi.advanceTimersByTimeAsync(1);
      expect(seen).toEqual(['pointerdown', 'pointermove']);
      await vi.advanceTimersByTimeAsync(80);
      await done;
      expect(seen).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup']);
    });

    it('realtime mode waits out the recorded gap before the first event too', async () => {
      const late = events.map((e) => ({ ...e, t: e.t + 30 }));
      const done = replayRecording(baseRecording(late), { canvas, mode: 'realtime' });
      await vi.advanceTimersByTimeAsync(29);
      expect(seen).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(seen).toEqual(['pointerdown']);
      await vi.advanceTimersByTimeAsync(120);
      await done;
      expect(seen).toHaveLength(4);
    });

    it('realtime mode keeps to the recorded times however long each event takes to handle', async () => {
      const at: number[] = [];
      const begun = performance.now();
      canvas.addEventListener('pointermove', () => { at.push(performance.now() - begun); vi.advanceTimersByTime(30); });
      const done = replayRecording(baseRecording(events), { canvas, mode: 'realtime' });
      await vi.advanceTimersByTimeAsync(200);
      await done;
      expect(at).toEqual([40, 80]);
    });

    it('flush mode replays every event without waiting on the clock', async () => {
      // A page open longer than the recording: its stamps fit before now with nothing to wait out.
      vi.advanceTimersByTime(1000);
      await replayRecording(baseRecording(events), { canvas, mode: 'flush' });
      expect(seen).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup']);
    }, 1000);

    it('flush mode, on a page open for less time than the recording spans, waits until its stamps fit', async () => {
      const done = replayRecording(baseRecording(events), { canvas, mode: 'flush' });
      await vi.advanceTimersByTimeAsync(60);
      expect(seen).toEqual([]);
      await vi.advanceTimersByTimeAsync(200);
      await done;
      expect(seen).toHaveLength(4);
    });
  });

  it('beforeFirstEvent runs exactly once, before the first event', async () => {
    const order: string[] = [];
    canvas.addEventListener('pointerdown', () => order.push('pointerdown'));
    canvas.addEventListener('pointerup', () => order.push('pointerup'));

    const rec = baseRecording([
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, target: 'canvas' },
      { type: 'pointerup',   t: 1, clientX: 0, clientY: 0, target: 'canvas' },
    ]);

    let beforeCalls = 0;
    await replayRecording(rec, {
      canvas,
      mode: 'flush',
      beforeFirstEvent: () => { beforeCalls++; order.push('before'); },
    });
    expect(beforeCalls).toBe(1);
    expect(order).toEqual(['before', 'pointerdown', 'pointerup']);
  });

  it("replays a move inside a gesture with its press's button state and pointer", async () => {
    const moves: Array<{ buttons: number; pointerId: number; pointerType: string }> = [];
    canvas.addEventListener('pointermove', (e) => {
      const pe = e as PointerEvent;
      moves.push({ buttons: pe.buttons, pointerId: pe.pointerId, pointerType: pe.pointerType });
    });
    const rec = baseRecording([
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, button: 0, buttons: 1, pointerType: 'pen', pointerId: 7, target: 'canvas' },
      { type: 'pointermove', t: 1, clientX: 4, clientY: 4, target: 'canvas' },
      { type: 'pointerup',   t: 2, clientX: 4, clientY: 4, button: 0, buttons: 0, pointerType: 'pen', pointerId: 7, target: 'canvas' },
      { type: 'pointermove', t: 3, clientX: 6, clientY: 6, target: 'canvas' },
    ]);
    await replayRecording(rec, { canvas, mode: 'flush' });
    expect(moves[0]?.pointerId).not.toBe(moves[1]?.pointerId);
    expect(moves).toEqual([
      { buttons: 1, pointerId: expect.any(Number), pointerType: 'pen' },
      { buttons: 0, pointerId: expect.any(Number), pointerType: 'mouse' },
    ]);
  });

  it('replays each move of a two-pointer gesture as its own pointer', async () => {
    const moves: Array<{ buttons: number; pointerId: number; isPrimary: boolean }> = [];
    canvas.addEventListener('pointermove', (e) => {
      const pe = e as PointerEvent;
      moves.push({ buttons: pe.buttons, pointerId: pe.pointerId, isPrimary: pe.isPrimary });
    });
    const down = (t: number, pointerId: number) =>
      ({ type: 'pointerdown', t, clientX: 0, clientY: 0, button: 0, buttons: 1, pointerType: 'touch', pointerId, target: 'canvas' }) as const;
    const up = (t: number, pointerId: number) =>
      ({ type: 'pointerup', t, clientX: 0, clientY: 0, button: 0, buttons: 0, pointerType: 'touch', pointerId, target: 'canvas' }) as const;
    const rec = baseRecording([
      down(0, 1),
      down(1, 2),
      { type: 'pointermove', t: 2, clientX: 1, clientY: 1, pointerId: 1, target: 'canvas' },
      { type: 'pointermove', t: 3, clientX: 2, clientY: 2, target: 'canvas' },
      up(4, 2),
      { type: 'pointermove', t: 5, clientX: 3, clientY: 3, target: 'canvas' },
      up(6, 1),
    ]);
    await replayRecording(rec, { canvas, mode: 'flush' });
    const [first, second] = moves.map((move) => move.pointerId);
    expect(first).toEqual(expect.any(Number));
    expect(second).not.toBe(first);
    expect(moves).toEqual([
      { buttons: 1, pointerId: first, isPrimary: true },
      { buttons: 1, pointerId: second, isPrimary: false },
      { buttons: 1, pointerId: first, isPrimary: true },
    ]);
  });

  it('replays a key with its physical code and repeat flag', async () => {
    const keys: Array<{ key: string; code: string; repeat: boolean }> = [];
    document.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      keys.push({ key: ke.key, code: ke.code, repeat: ke.repeat });
    });
    const rec = baseRecording([
      { type: 'keydown', t: 0, key: 'º', code: 'Digit0', m: 1 | 4, target: 'document' },
      { type: 'keydown', t: 1, key: 'º', code: 'Digit0', repeat: true, m: 1 | 4, target: 'document' },
    ]);
    await replayRecording(rec, { canvas, mode: 'flush' });
    expect(keys).toEqual([
      { key: 'º', code: 'Digit0', repeat: false },
      { key: 'º', code: 'Digit0', repeat: true },
    ]);
  });

  it.each(['canvas', 'document'] as const)('follows a drag out and back through a %s continuation', async (target) => {
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 20, 20));
    const seen: string[] = [];
    const types = ['pointermove', 'pointerup'];
    const listen = (event: Event) => seen.push(event.target === canvas ? 'canvas' : 'document');
    for (const type of types) document.addEventListener(type, listen);
    const at = { target: 'canvas' as const, t: 0, clientX: 5, clientY: 5, pointerId: 1 };
    try {
      await replayRecording(baseRecording([
        { ...at, type: 'pointerdown', buttons: 1 },
        { ...at, type: 'pointermove', clientX: 25, target },
        { ...at, type: 'pointermove' },
        { ...at, type: 'pointerup', clientX: 25, target },
      ]), { canvas });
    } finally {
      for (const type of types) document.removeEventListener(type, listen);
    }
    expect(seen).toEqual(['document', 'canvas', 'document']);
  });

  it('round-trips a WebKit pinch, skips the wheel copy, and ends the stream', async () => {
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    canvas.dispatchEvent(Object.assign(new Event('gesturestart'), { clientX: 5, clientY: 6, scale: 1, rotation: 0 }));
    canvas.dispatchEvent(Object.assign(new Event('gesturechange'), { clientX: 5, clientY: 6, scale: 1.25, rotation: 10 }));
    canvas.addEventListener('wheel', takeEvent, { once: true });
    canvas.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true }));
    const recording = await deserializeRecording(await serializeRecording(recorder.stop()));
    const seen: unknown[] = [];
    for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'wheel']) {
      canvas.addEventListener(type, (event) => {
        const sample = event as Event & { scale: number; rotation: number };
        seen.push([sample.type, sample.scale, sample.rotation]);
      });
    }
    await replayRecording(recording, { canvas });
    expect(seen).toEqual([['gesturestart', 1, 0], ['gesturechange', 1.25, 10], ['gestureend', 1.25, 10]]);
  });

  it('saves the latest unsampled position before a recorded shortcut', async () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'events-only' });
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 5 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 9 }));
    canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F2' }));
    const seen: Array<number | string> = [];
    canvas.addEventListener('pointerenter', (e) => seen.push(e.clientX));
    canvas.addEventListener('pointermove', (e) => seen.push(e.clientX));
    canvas.addEventListener('keydown', (e) => seen.push(e.key));
    await replayRecording(rec.stop(), { canvas });
    expect(seen).toEqual([5, 9, 'F2']);
  });

  it('routes "other" target events to the canvas as a fallback', async () => {
    const seen: string[] = [];
    canvas.addEventListener('pointermove', () => seen.push('canvas'));
    document.addEventListener('pointermove', () => seen.push('document'));

    const rec = baseRecording([
      { type: 'pointermove', t: 0, clientX: 5, clientY: 5, target: 'other' },
    ]);
    await replayRecording(rec, { canvas, mode: 'flush' });
    // Canvas handler fires first (event was dispatched on the canvas);
    // document fires via bubbling.
    expect(seen[0]).toBe('canvas');
  });
  it("replays a wheel in the deltaMode it was recorded in", async () => {
    const modes: number[] = [];
    canvas.addEventListener('wheel', (e) => modes.push((e as WheelEvent).deltaMode));
    await replayRecording(baseRecording([
      { type: 'wheel', t: 0, clientX: 0, clientY: 0, deltaY: 3, deltaMode: 1, target: 'canvas' },
      { type: 'wheel', t: 0, clientX: 0, clientY: 0, deltaY: 40, target: 'canvas' },
    ]), { canvas, mode: 'flush' });
    expect(modes).toEqual([1, 0]);
  });
  it("replays a move's own button state over its press's, and a move naming no button as changing none", async () => {
    const moves: Array<[number, number]> = [];
    canvas.addEventListener('pointermove', (e) => moves.push([(e as PointerEvent).button, (e as PointerEvent).buttons]));
    await replayRecording(baseRecording([
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, button: 0, buttons: 1, pointerId: 1, target: 'canvas' },
      { type: 'pointermove', t: 1, clientX: 2, clientY: 2, button: 2, buttons: 3, target: 'canvas' },
      { type: 'pointermove', t: 2, clientX: 4, clientY: 4, target: 'canvas' },
    ]), { canvas, mode: 'flush' });
    expect(moves).toEqual([[2, 3], [-1, 1]]);
  });
  it("replays a pen's pressure, tilt and twist", async () => {
    const seen: Array<[number, number, number, number]> = [];
    const note = (e: Event): void => {
      const pe = e as PointerEvent;
      seen.push([pe.pressure, pe.tiltX, pe.tiltY, pe.twist]);
    };
    canvas.addEventListener('pointerdown', note);
    canvas.addEventListener('pointermove', note);
    await replayRecording(baseRecording([
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, buttons: 1, pointerType: 'pen', pointerId: 2, pressure: 0.75, tiltX: 30, tiltY: -10, twist: 45, target: 'canvas' },
      { type: 'pointermove', t: 1, clientX: 2, clientY: 2, pressure: 0.25, tiltX: 20, tiltY: 5, twist: 90, target: 'canvas' },
    ]), { canvas, mode: 'flush' });
    expect(seen).toEqual([[0.75, 30, -10, 45], [0.25, 20, 5, 90]]);
  });
  it('cancels the presses and releases the keys it still holds when stopped', async () => {
    const seen: string[] = [];
    for (const type of ['pointerdown', 'pointercancel', 'keydown', 'keyup']) {
      canvas.addEventListener(type, (e) => seen.push(`${type}:${(e as PointerEvent).pointerId ?? (e as KeyboardEvent).key}`));
    }
    const controller = new AbortController();
    await replayRecording(baseRecording([
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, buttons: 1, pointerId: 3, target: 'canvas' },
      { type: 'keydown', t: 0, key: 'Shift', code: 'ShiftLeft', target: 'canvas' },
      { type: 'pointermove', t: 0, clientX: 2, clientY: 2, target: 'canvas' },
      { type: 'pointerup', t: 0, clientX: 2, clientY: 2, pointerId: 3, target: 'canvas' },
    ]), { canvas, mode: 'flush', signal: controller.signal, onEvent: (e) => { if (e.type === 'pointermove') controller.abort(); } });
    const id = seen[0]?.match(/^pointerdown:(\d+)$/)?.[1];
    expect(id).toBeDefined();
    expect(seen).toEqual([`pointerdown:${id}`, 'keydown:Shift', `pointercancel:${id}`, 'keyup:Shift']);
  });
});

describe('replayRecording when stopped', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('ends a flush replay waiting on a frame that never comes, as in a hidden tab', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const controller = new AbortController();
    const done = replayRecording(baseRecording([
      { type: 'keydown', t: 0, key: 'a', target: 'canvas' },
      { type: 'keyup', t: 1, key: 'a', target: 'canvas' },
    ]), { canvas, mode: 'flush', signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    await expect(Promise.race([done.then(() => 'ended'), new Promise((r) => setTimeout(() => r('pending'), 50))])).resolves.toBe('ended');
  });

  it('ends on abort while its baseline is still being prepared, dispatching nothing', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const seen: string[] = [];
    canvas.addEventListener('pointerdown', () => seen.push('pointerdown'));
    const controller = new AbortController();
    const done = replayRecording(baseRecording([{ type: 'pointerdown', t: 0, clientX: 0, clientY: 0, target: 'canvas' }]), {
      canvas, mode: 'flush', signal: controller.signal, beforeFirstEvent: () => new Promise<void>(() => {}),
    });
    controller.abort();
    await done;
    expect(seen).toEqual([]);
  });

  it('dispatches no event once its progress callback aborts the replay', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const seen: string[] = [];
    canvas.addEventListener('keydown', (e) => seen.push((e as KeyboardEvent).key));
    const controller = new AbortController();
    await replayRecording(baseRecording([
      { type: 'keydown', t: 0, key: 'a', target: 'canvas' },
      { type: 'keydown', t: 0, key: 'b', code: 'KeyB', target: 'canvas' },
    ]), { canvas, mode: 'realtime', signal: controller.signal, onEvent: (e) => { if (e.code === 'KeyB') controller.abort(); } });
    expect(seen).toEqual(['a']);
  });
});

describe('replayRecording over a canvas that has moved', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const placeAt = (el: Element, left: number, top: number): void => {
    el.getBoundingClientRect = () => ({ left, top, x: left, y: top, width: 100, height: 100, right: left + 100, bottom: top + 100, toJSON: () => ({}) });
  };

  it('moves each pointer and wheel position with the canvas, and leaves a file that names no origin as it was', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    placeAt(canvas, 10, 20);
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 15, clientY: 25, pointerId: 1, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 15, clientY: 25, pointerId: 1 }));
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, clientX: 30, clientY: 40, deltaY: 5 }));
    const recording = recorder.stop();
    expect(recording.origin).toEqual({ left: 10, top: 20 });

    placeAt(canvas, 110, 70);
    const seen: Array<[string, number, number]> = [];
    for (const type of ['pointerdown', 'pointerup', 'wheel']) {
      canvas.addEventListener(type, (e) => seen.push([type, (e as MouseEvent).clientX, (e as MouseEvent).clientY]));
    }
    await replayRecording(recording, { canvas, mode: 'realtime' });
    expect(seen).toEqual([['pointerdown', 115, 75], ['pointerup', 115, 75], ['wheel', 130, 90]]);

    seen.length = 0;
    placeAt(canvas, 0, 0);
    const { origin: _origin, ...legacy } = recording;
    await replayRecording(legacy, { canvas, mode: 'realtime' });
    expect(seen).toEqual([['pointerdown', 15, 25], ['pointerup', 15, 25], ['wheel', 30, 40]]);
  });
});
