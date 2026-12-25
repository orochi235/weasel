import type { CanvasSource } from '@weasel-js/loupe';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drawSourceLens } from '../sourceLens';
import { captureRect } from './captureRect';
import type { LensSourceRequest } from './lensSource';
import { CAPTURE_HOLD_MS, createPixelSource, NO_CANVAS, NO_FRAME, NOT_SHOWN } from './pixelSource';

vi.mock('../sourceLens', async (original) => ({
  ...(await original<typeof import('../sourceLens')>()),
  drawSourceLens: vi.fn(),
}));

vi.mock('./captureRect', async (original) => {
  const real = await original<typeof import('./captureRect')>();
  return { ...real, captureRect: vi.fn(real.captureRect) };
});

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 130, y: 70 },
  factor: 4,
  size: { width: 80, height: 40 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => {} });
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ctx,
  ) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  vi.mocked(drawSourceLens).mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** A canvas source 400×200 backing px over a 200×100 CSS box at (0, 0) in its host, so 2 px per CSS px. */
function fakeSource(frame: { width: number; height: number } | null = { width: 400, height: 200 }) {
  const release = vi.fn();
  const retain = vi.fn(() => release);
  const source = {
    canvas: { width: 400, height: 200 },
    captured: true,
    box: () => ({ x: 0, y: 0, width: 200, height: 100 }),
    capture: () => {},
    frame: () => frame,
    pixel: () => null,
    retain,
    subscribeFrame: () => () => {},
  } as unknown as CanvasSource;
  return { source, retain, release };
}

function hostAt(left: number, top: number): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width: 200,
      height: 100,
      right: left + 200,
      bottom: top + 100,
      x: left,
      y: top,
    }) as DOMRect;
  document.body.append(el);
  return el;
}

/** A 2D context whose `clearRect` is recorded, handed to every canvas until the returned restore runs. */
function recordingContext() {
  const clearRect = vi.fn();
  const ctx = new Proxy(
    { clearRect, canvas: { width: 80, height: 40 } },
    { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => {}) },
  );
  const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  return { clearRect, restore: () => spy.mockRestore() };
}

describe('createPixelSource', () => {
  it('paints each cell from the canvas with the reticle in the host’s px', () => {
    const frames: (() => void)[] = [];
    const host = hostAt(100, 50);
    const { source } = fakeSource();
    const pixels = createPixelSource<null>({
      source,
      host: () => host,
      onFrame: (r) => frames.push(r),
    });
    const slot = document.createElement('div');
    pixels.attach(slot, request);
    expect(slot.querySelector('canvas')).not.toBeNull();
    frames.shift()?.();
    expect(vi.mocked(drawSourceLens).mock.calls[0][1]).toMatchObject({
      aim: { x: 30, y: 20 },
      factor: { x: 4, y: 4 },
      source,
      placement: { box: { x: 0, y: 0, width: 200, height: 100 } },
    });
    expect(pixels.label(request)).toBe('Pixels 2×');
  });

  it('clears a cell once the getter hands it no canvas', () => {
    const frames: (() => void)[] = [];
    const { source } = fakeSource();
    let current: CanvasSource | null = source;
    const pixels = createPixelSource<null>({
      source: () => current,
      onFrame: (r) => frames.push(r),
    });
    const { clearRect, restore } = recordingContext();
    pixels.attach(document.createElement('div'), request);
    frames.shift()?.();
    current = null;
    clearRect.mockClear();
    frames.shift()?.();
    expect(clearRect).toHaveBeenCalledWith(0, 0, 80, 40);
    restore();
  });

  it('holds the canvas while any cell is attached, and lets go after the last', () => {
    const { source, retain, release } = fakeSource();
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    const a = pixels.attach(document.createElement('div'), request);
    const b = pixels.attach(document.createElement('div'), { ...request, lensId: 'b' });
    expect(retain).toHaveBeenCalledTimes(1);
    a.detach();
    expect(release).not.toHaveBeenCalled();
    b.detach();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('takes one hold when retaining redraws at once and a frame listener captures', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ close() {} })),
    );
    const { source, release } = fakeSource();
    let pixels: ReturnType<typeof createPixelSource<null>> | null = null;
    const retain = vi.fn(() => {
      void pixels?.capture?.(request);
      return release;
    });
    const reentrant = { ...source, retain } as CanvasSource;
    pixels = createPixelSource<null>({ source: reentrant, onFrame: () => {} });
    const handle = pixels.attach(document.createElement('div'), request);
    expect(retain).toHaveBeenCalledTimes(1);
    handle.detach();
    await vi.advanceTimersByTimeAsync(CAPTURE_HOLD_MS);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('captures the lens’s patch of the frame, and closes a side’s previous bitmap', async () => {
    const made: { close: ReturnType<typeof vi.fn>; args: number[] }[] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (_src: unknown, ...args: number[]) => {
        const b = { close: vi.fn(), args };
        made.push(b);
        return b;
      }),
    );
    const { source } = fakeSource();
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    const at = { ...request, reticle: { x: 100, y: 50 } };
    const got = await pixels.capture?.(at);
    // 80×40 CSS px at 4× is 20×10 CSS px of canvas around (100, 50): backing px 180..220 by 90..110.
    expect(made[0].args).toEqual([180, 90, 40, 20]);
    expect(got).toMatchObject({ dpr: 2, box: { width: 20, height: 10 }, at: { x: 10, y: 5 } });
    await pixels.capture?.(at);
    expect(made[0].close).toHaveBeenCalled();
    expect(made[1].close).not.toHaveBeenCalled();
  });

  it('reports the density it cropped at, though the canvas is resized while the bitmap is made', async () => {
    const frame = { width: 400, height: 200 };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        frame.width = 800;
        frame.height = 400;
        return { close() {} };
      }),
    );
    const { source } = fakeSource(frame);
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    const got = await pixels.capture?.({ ...request, reticle: { x: 100, y: 50 } });
    expect(got).toMatchObject({ dpr: 2, box: { width: 20, height: 10 }, at: { x: 10, y: 5 } });
  });

  it('crops a video frame by its intrinsic size, not its width attribute', async () => {
    const made: number[][] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (_src: unknown, ...args: number[]) => {
        made.push(args);
        return { close() {} };
      }),
    );
    const video = { videoWidth: 400, videoHeight: 200, width: 0, height: 0 };
    const { source } = fakeSource(video as unknown as { width: number; height: number });
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    const got = await pixels.capture?.({ ...request, reticle: { x: 100, y: 50 } });
    expect(made[0]).toEqual([180, 90, 40, 20]);
    expect(got).toMatchObject({ dpr: 2, box: { width: 20, height: 10 } });
  });

  it('captures one canvas with no host without reading a document, which a worker lacks', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ close() {} })),
    );
    const { source } = fakeSource();
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    vi.mocked(captureRect).mockClear();
    await pixels.capture?.(request);
    expect(vi.mocked(captureRect).mock.calls[0]?.[0]).toBeUndefined();
  });

  it('holds a captured canvas for a while after a capture, with no cell attached', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ close() {} })),
    );
    const { source, retain, release } = fakeSource();
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    await pixels.capture?.(request);
    expect(retain).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(CAPTURE_HOLD_MS);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('holds a captured canvas for a while after a sample, so an eyedropper with no lens gets frames', () => {
    vi.useFakeTimers();
    const { source, retain, release } = fakeSource();
    const pixels = createPixelSource<null>({ source, onFrame: () => {} });
    pixels.sample?.({ x: 10, y: 10 });
    expect(retain).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(CAPTURE_HOLD_MS / 2);
    pixels.sample?.({ x: 10, y: 10 });
    vi.advanceTimersByTime(CAPTURE_HOLD_MS / 2);
    expect(release).not.toHaveBeenCalled();
    vi.advanceTimersByTime(CAPTURE_HOLD_MS / 2);
    expect(release).toHaveBeenCalledTimes(1);
    expect(retain).toHaveBeenCalledTimes(1);
  });

  it('tells its subscribers about the canvas the getter names now, not the one it named when they subscribed', () => {
    const frameOf = () => {
      const listeners = new Set<() => void>();
      const { source } = fakeSource();
      const live = {
        ...source,
        subscribeFrame: (fn: () => void) => {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
      } as CanvasSource;
      const emit = () => {
        for (const fn of listeners) fn();
      };
      return { live, emit, listeners };
    };
    const a = frameOf();
    const b = frameOf();
    let current: CanvasSource | null = null;
    const pixels = createPixelSource<null>({ source: () => current, onFrame: () => {} });
    const heard = vi.fn();
    const off = pixels.subscribe(heard);
    current = a.live;
    pixels.refresh?.();
    expect(heard).toHaveBeenCalledTimes(1);
    a.emit();
    expect(heard).toHaveBeenCalledTimes(2);
    current = b.live;
    pixels.refresh?.();
    expect(heard).toHaveBeenCalledTimes(3);
    expect(a.listeners.size).toBe(0);
    b.emit();
    expect(heard).toHaveBeenCalledTimes(4);
    off();
    expect(b.listeners.size).toBe(0);
  });

  it('says why it has nothing to capture', async () => {
    const empty = createPixelSource<null>({ source: () => null, onFrame: () => {} });
    expect(empty.status()).toBe(NO_CANVAS);
    expect(await empty.capture?.(request)).toEqual({ reason: NO_CANVAS });
    const { source } = fakeSource(null);
    const blank = createPixelSource<null>({ source, onFrame: () => {} });
    expect(await blank.capture?.(request)).toEqual({ reason: NO_FRAME });
  });

  it('captures nothing from a canvas whose box has no area', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ close() {} })),
    );
    const { source } = fakeSource();
    const hidden = { ...source, box: () => ({ x: 0, y: 0, width: 0, height: 0 }) } as CanvasSource;
    const pixels = createPixelSource<null>({ source: hidden, onFrame: () => {} });
    expect(await pixels.capture?.(request)).toEqual({ reason: NOT_SHOWN });
    expect(createImageBitmap).not.toHaveBeenCalled();
  });
});

it('retries a failed initial retain and releases the recovered attachment', () => {
  const { source, retain, release } = fakeSource();
  retain.mockImplementationOnce(() => {
    throw new Error('redraw failed');
  });
  const pixels = createPixelSource<null>({ source, onFrame: () => {} });
  const slot = document.createElement('div');
  expect(() => pixels.attach(slot, request)).toThrow('redraw failed');
  pixels.attach(slot, request).detach();
  expect(retain).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledOnce();
});

it('labels the density of the frame still presented during a backing resize', () => {
  const { source } = fakeSource({ width: 400, height: 200 });
  source.canvas.width = 600;
  const pixels = createPixelSource<null>({ source, onFrame: () => {} });
  expect(pixels.label(request)).toBe('Pixels 2×');
});

it('reports a hidden canvas unavailable', () => {
  const { source } = fakeSource();
  const hidden = { ...source, box: () => ({ x: 0, y: 0, width: 0, height: 0 }) };
  expect(createPixelSource({ source: hidden, onFrame: () => {} }).status()).toBe(NOT_SHOWN);
});

it('notifies existing listeners when a new subscription finds a canvas', () => {
  let current: CanvasSource | null = null;
  const pixels = createPixelSource({ source: () => current, onFrame: () => {} });
  const listener = vi.fn();
  pixels.subscribe(listener);
  current = fakeSource().source;
  pixels.subscribe(() => {});
  expect(listener).toHaveBeenCalledOnce();
});
