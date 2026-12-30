import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPointerRecognizer, type InputEvent } from '@weasel-js/gestures';
import { flushTimes, replayRecording } from './replay';
import type { Recording } from './recorder';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

/** A canvas whose pointer events feed a real recognizer, on the page's clock, as the dispatcher's do: each sample
 *  carries its event's `timeStamp`. Answers the kinds of event the recognizer dispatched. */
function recognizing(): { canvas: HTMLCanvasElement; kinds: string[] } {
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const kinds: string[] = [];
  const recognizer = createPointerRecognizer({
    clock: { now: () => performance.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (t) => clearTimeout(t as number) },
    sink: {
      dispatch: (ev: InputEvent) => {
        kinds.push(ev.kind);
        return ev.kind === 'longpress' ? 'handled' : 'unhandled';
      },
      multiTouchInFlight: () => false,
    },
  });
  const sample = (e: PointerEvent) => ({ pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, timeStamp: e.timeStamp, ...MODS });
  canvas.addEventListener('pointerdown', (e) => recognizer.press({ ...sample(e), x: e.clientX, y: e.clientY, pointerType: e.pointerType }));
  canvas.addEventListener('pointermove', (e) => recognizer.move(sample(e)));
  canvas.addEventListener('pointerup', (e) => recognizer.release(sample(e)));
  return { canvas, kinds };
}

const recording = (events: Recording['events']): Recording => ({
  version: 1, startedAt: new Date().toISOString(), viewport: { width: 800, height: 600 }, scene: null, events,
});

/** Two mouse clicks at one point, `gap` ms apart. */
function twoClicks(gap: number): Recording['events'] {
  const at = { clientX: 10, clientY: 10, target: 'canvas' as const, pointerType: 'mouse', pointerId: 1, button: 0 };
  return [
    { ...at, type: 'pointerdown', t: 0, buttons: 1 }, { ...at, type: 'pointerup', t: 50, buttons: 0 },
    { ...at, type: 'pointerdown', t: gap, buttons: 1 }, { ...at, type: 'pointerup', t: gap + 50, buttons: 0 },
  ];
}

describe('a flush replay keeps the recorded spacing between inputs', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('replays two clicks 700 ms apart as two clicks, not a double-click', async () => {
    const { canvas, kinds } = recognizing();
    await replayRecording(recording(twoClicks(700)), { canvas, mode: 'flush' });
    expect(kinds.filter((k) => k === 'click')).toHaveLength(2);
    expect(kinds).not.toContain('doubleclick');
  });

  it('replays two clicks 200 ms apart as a double-click', async () => {
    const { canvas, kinds } = recognizing();
    await replayRecording(recording(twoClicks(200)), { canvas, mode: 'flush' });
    expect(kinds).toContain('doubleclick');
  });

  it('waits out a touch hold, so its long-press fires as it did when recorded', async () => {
    const { canvas, kinds } = recognizing();
    const at = { clientX: 10, clientY: 10, target: 'canvas' as const, pointerType: 'touch', pointerId: 2, button: 0 };
    await replayRecording(recording([
      { ...at, type: 'pointerdown', t: 0, buttons: 1 }, { ...at, type: 'pointerup', t: 700, buttons: 0 },
    ]), { canvas, mode: 'flush' });
    expect(kinds).toContain('longpress');
  });

  it('keeps the recorded spacing when realtime dispatch catches up after a stall', async () => {
    const { canvas } = recognizing();
    const stamps: number[] = [];
    canvas.addEventListener('pointerup', (e) => stamps.push(e.timeStamp));
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
    try {
      const done = replayRecording(recording(twoClicks(700)), {
        canvas, onEvent: (_e, i) => { if (i === 0) vi.advanceTimersByTime(1000); },
      });
      await vi.runAllTimersAsync();
      await done;
      expect(stamps[1]! - stamps[0]!).toBe(700);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not wait for a frame before releasing a short tap', async () => {
    const { canvas, kinds } = recognizing();
    const at = { clientX: 10, clientY: 10, target: 'canvas' as const, pointerType: 'touch', pointerId: 2 };
    const frame = vi.fn((callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 650));
    vi.stubGlobal('requestAnimationFrame', frame);
    try {
      await replayRecording(recording([
        { ...at, type: 'pointerdown', t: 0, buttons: 1 },
        { ...at, type: 'pointerup', t: 30, buttons: 0 },
      ]), { canvas, mode: 'flush' });
      expect(frame).not.toHaveBeenCalled();
      expect(kinds).not.toContain('longpress');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('waits through the recorded stop time when a touch is still down', async () => {
    const { canvas, kinds } = recognizing();
    const rec = recording([
      { type: 'pointerdown', t: 0, target: 'canvas', pointerType: 'touch', pointerId: 2, buttons: 1, clientX: 10, clientY: 10 },
    ]);
    await replayRecording({ ...rec, duration: 700 }, { canvas, mode: 'flush' });
    expect(kinds).toContain('longpress');
  });

  it('stamps every event in the past and above zero, in order', async () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const stamps: number[] = [];
    for (const type of ['pointerdown', 'pointerup']) canvas.addEventListener(type, (e) => stamps.push(e.timeStamp));
    await replayRecording(recording(twoClicks(700)), { canvas, mode: 'flush' });
    expect(stamps).toHaveLength(4);
    expect(stamps[2]! - stamps[0]!).toBeCloseTo(700);
    for (const s of stamps) expect(s).toBeGreaterThan(0);
    expect(stamps.at(-1)!).toBeLessThanOrEqual(performance.now());
  });
});

describe('flushTimes', () => {
  const at = (...ts: number[]) => ts.map((t) => ({ t }));

  it('keeps the recorded times, from the first, when they fit the page', () => {
    expect(flushTimes(at(5, 105, 905), 10_000)).toEqual([0, 100, 900]);
  });

  it('shortens only the long idle gaps of a recording longer than the page has been open, keeping them pauses', () => {
    const times = flushTimes(at(0, 100, 60_000, 60_200), 1_000);
    expect(times[1]).toBe(100);
    expect(times[3]! - times[2]!).toBe(200);
    // Still longer than a double-click window or a long-press hold.
    expect(times[2]! - times[1]!).toBeGreaterThan(1_000);
    expect(times[2]! - times[1]!).toBeLessThan(60_000);
  });
});
