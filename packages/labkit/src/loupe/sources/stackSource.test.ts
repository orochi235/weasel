import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CanvasStackContextValue } from '../../canvas/CanvasStackContext';
import { DEFAULT_FRAME } from '../../canvas/worldSpec';
import { drawCanvasLens } from '../canvasLens';
import type { LensSourceRequest } from './lensSource';
import { createStackSource } from './stackSource';

vi.mock('../canvasLens', async (original) => ({
  ...(await original<typeof import('../canvasLens')>()),
  drawCanvasLens: vi.fn(),
}));

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 130, y: 70 },
  factor: 4,
  size: { width: 80, height: 60 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 2,
};

beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => {} });
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ctx,
  ) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  vi.mocked(drawCanvasLens).mockClear();
  document.body.replaceChildren();
});

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function stackAt(left: number, top: number, dpr = 2): CanvasStackContextValue {
  const element = document.createElement('div');
  element.getBoundingClientRect = () =>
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
  Object.defineProperty(element, 'offsetWidth', { value: 200 });
  Object.defineProperty(element, 'offsetHeight', { value: 100 });
  document.body.append(element);
  return {
    view: { zoom: 1, pan: { x: 0, y: 0 } },
    frame: DEFAULT_FRAME,
    surface: {
      element: { current: element },
      size: { width: 200, height: 100, dpr },
      canvases: { current: new Map([['ink', canvasOf(200 * dpr, 100 * dpr)]]) },
      layers: [{ id: 'ink', visible: true, render: () => {} }] as never,
    },
  };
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

describe('createStackSource', () => {
  it('clears a cell once the stack is gone', () => {
    const frames: (() => void)[] = [];
    let stack: CanvasStackContextValue | null = stackAt(100, 50);
    const source = createStackSource<null>({
      onFrame: (run) => frames.push(run),
      stack: () => stack,
      mode: 'pixel',
    });
    const { clearRect, restore } = recordingContext();
    source.attach(document.createElement('div'), request);
    frames.shift()?.();
    stack = null;
    clearRect.mockClear();
    frames.shift()?.();
    expect(clearRect).toHaveBeenCalledWith(0, 0, 80, 40);
    restore();
  });

  it('draws the stack through lensCamera with the reticle in the stack’s own px', () => {
    const frames: (() => void)[] = [];
    const stack = stackAt(100, 50);
    const source = createStackSource<null>({
      onFrame: (run) => frames.push(run),
      stack: () => stack,
      mode: 'vector',
    });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request);
    const canvas = slot.querySelector('canvas');
    expect(canvas?.width).toBe(160);
    expect(canvas?.height).toBe(120);
    frames.shift()?.();
    expect(vi.mocked(drawCanvasLens).mock.calls[0][1]).toMatchObject({
      aim: { x: 30, y: 20 },
      factor: { x: 4, y: 4 },
      mode: 'vector',
      dpr: 2,
    });
    handle.detach();
    expect(slot.querySelector('canvas')).toBeNull();
  });

  it('keeps redrawing while attached, and stops once detached', () => {
    const frames: (() => void)[] = [];
    const stack = stackAt(0, 0);
    const source = createStackSource<null>({
      onFrame: (run) => frames.push(run),
      stack: () => stack,
      mode: 'vector',
    });
    const handle = source.attach(document.createElement('div'), request);
    frames.shift()?.();
    expect(frames).toHaveLength(1);
    handle.detach();
    frames.shift()?.();
    expect(frames).toHaveLength(0);
    expect(drawCanvasLens).toHaveBeenCalledTimes(1);
  });

  it('resizes its canvas to a new request', () => {
    const stack = stackAt(0, 0);
    const source = createStackSource<null>({
      onFrame: () => {},
      stack: () => stack,
      mode: 'vector',
    });
    const slot = document.createElement('div');
    const handle = source.attach(slot, request);
    handle.update({ ...request, size: { width: 40, height: 30 }, dpr: 1 });
    expect(slot.querySelector('canvas')?.width).toBe(40);
  });

  it('enlarges the stack’s pixels at the stack’s own density, labeled with it', () => {
    const frames: (() => void)[] = [];
    const stack = stackAt(0, 0, 3);
    const source = createStackSource<null>({
      onFrame: (run) => frames.push(run),
      stack: () => stack,
      mode: 'pixel',
    });
    expect(source.kind).toBe('pixels');
    expect(source.produces).toBe('pixels');
    expect(source.label(request)).toBe('Pixels 3×');
    source.attach(document.createElement('div'), request);
    frames.shift()?.();
    expect(vi.mocked(drawCanvasLens).mock.calls[0][1]).toMatchObject({
      mode: 'pixel',
      // The screen's, which the pixel grid is drawn at too, whatever DPR the lens asks for.
      dpr: 1,
      sourceDpr: 3,
    });
  });

  it('captures the patch of the stack’s presented pixels in pixel mode, and only there', async () => {
    const made: number[][] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (_src: unknown, ...args: number[]) => {
        made.push(args);
        return { close() {} };
      }),
    );
    const stack = stackAt(100, 50);
    const pixels = createStackSource<null>({
      onFrame: () => {},
      stack: () => stack,
      mode: 'pixel',
    });
    // 80×60 CSS px at 4× is 20×15 CSS px around (30, 20): 40..80 by 25..55 at the stack's 2 px per CSS px.
    const got = await pixels.capture?.(request);
    expect(made[0]).toEqual([40, 25, 40, 30]);
    expect(got).toMatchObject({ dpr: 2, box: { width: 20, height: 15 }, at: { x: 10, y: 7.5 } });
    vi.unstubAllGlobals();
    const live = createStackSource<null>({ onFrame: () => {}, stack: () => stack, mode: 'vector' });
    expect(live.capture).toBeUndefined();
  });

  it('captures at the backing store’s own scale, which rounding puts off the nominal DPR', async () => {
    const made: number[][] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (_src: unknown, ...args: number[]) => {
        made.push(args);
        return { close() {} };
      }),
    );
    const stack = stackAt(0, 0, 1.25);
    const surface = stack.surface as NonNullable<typeof stack.surface>;
    // 202×101 CSS px at DPR 1.25 is backed by 253×126 px.
    surface.size = { width: 202, height: 101, dpr: 1.25 };
    surface.canvases.current?.set('ink', canvasOf(253, 126));
    const pixels = createStackSource<null>({
      onFrame: () => {},
      stack: () => stack,
      mode: 'pixel',
    });
    const got = await pixels.capture?.({
      ...request,
      reticle: { x: 100, y: 50 },
      size: { width: 8, height: 8 },
    });
    const kx = 253 / 202;
    const ky = 126 / 101;
    expect(made[0]).toEqual([
      Math.floor(99 * kx),
      Math.floor(49 * ky),
      expect.any(Number),
      expect.any(Number),
    ]);
    expect(got).toMatchObject({ dpr: kx });
    vi.unstubAllGlobals();
  });

  it('tells its subscribers of every repaint of the stack there is now, mounted after they subscribed', () => {
    let stack: CanvasStackContextValue | null = null;
    const source = createStackSource<null>({
      onFrame: () => {},
      stack: () => stack,
      mode: 'pixel',
    });
    const heard = vi.fn();
    const off = source.subscribe(heard);
    const painters = new Set<() => void>();
    stack = stackAt(0, 0);
    (stack.surface as NonNullable<typeof stack.surface>).paints = (fn) => {
      painters.add(fn);
      return () => painters.delete(fn);
    };
    source.refresh?.();
    expect(heard).toHaveBeenCalledTimes(1);
    for (const fn of painters) fn();
    expect(heard).toHaveBeenCalledTimes(2);
    off();
    expect(painters.size).toBe(0);
  });

  it('hears the ticks of a timed layer added to a hand-assembled stack after it subscribed', () => {
    const stack = stackAt(0, 0);
    const surface = stack.surface as NonNullable<typeof stack.surface>;
    const tickers = new Set<() => void>();
    surface.ticks = (fn) => {
      tickers.add(fn);
      return () => tickers.delete(fn);
    };
    const source = createStackSource<null>({
      onFrame: () => {},
      stack: () => stack,
      mode: 'pixel',
    });
    const heard = vi.fn();
    source.subscribe(heard);
    expect(tickers.size).toBe(0);
    surface.layers = [{ id: 'ink', visible: true, timed: true, render: () => {} }];
    source.refresh?.();
    for (const fn of tickers) fn();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('notifies readers when a static stack mounts, hides a layer, and detaches', () => {
    let stack: CanvasStackContextValue | null = null;
    const source = createStackSource({ onFrame: () => {}, stack: () => stack, mode: 'pixel' });
    const heard = vi.fn();
    source.subscribe(heard);
    stack = stackAt(0, 0);
    const surface = stack.surface as NonNullable<typeof stack.surface>;
    source.refresh?.();
    expect(heard).toHaveBeenCalledTimes(1);
    surface.layers = surface.layers.map((layer) => ({ ...layer, visible: false }));
    source.refresh?.();
    expect(heard).toHaveBeenCalledTimes(2);
    surface.element.current = null;
    source.refresh?.();
    expect(source.status()).toBe('no canvas stack here');
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('says why when there is no stack', () => {
    const source = createStackSource<null>({
      onFrame: () => {},
      stack: () => null,
      mode: 'vector',
    });
    expect(source.status()).toBe('no canvas stack here');
  });
});
