import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCanvasSource, sourceRegion } from './canvasSource';

// jsdom has no canvas to draw into, so the snapshot and probe canvases are a
// stand-in that records what was copied. What the copied pixels look like is
// `pixelSource.browser.test.tsx`'s job, in labkit.

interface FakeCtx {
  globalCompositeOperation: string;
  drawImage: ReturnType<typeof vi.fn>;
  getImageData: () => { data: Uint8ClampedArray };
}

let made: Array<{ width: number; height: number; ctx: FakeCtx }> = [];

class FakeOffscreen {
  ctx: FakeCtx = {
    globalCompositeOperation: 'source-over',
    drawImage: vi.fn(),
    getImageData: () => ({ data: Uint8ClampedArray.from([10, 20, 30, 255]) }),
  };
  constructor(
    public width: number,
    public height: number,
  ) {
    made.push(this);
  }
  getContext() {
    return this.ctx;
  }
}

beforeEach(() => {
  made = [];
  vi.stubGlobal('OffscreenCanvas', FakeOffscreen);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function canvas(width = 200, height = 100): HTMLCanvasElement {
  // A canvas stand-in: `getContext` is what tells it apart from a context.
  return { width, height, getContext: () => null } as unknown as HTMLCanvasElement;
}

function gl(preserveDrawingBuffer: boolean, c = canvas()): WebGLRenderingContext {
  return {
    canvas: c,
    drawArrays: () => undefined,
    getContextAttributes: () => ({ preserveDrawingBuffer }),
  } as unknown as WebGLRenderingContext;
}

describe('createCanvasSource', () => {
  it('captures a WebGL context that does not preserve its buffer', () => {
    expect(createCanvasSource(gl(false)).captured).toBe(true);
    expect(createCanvasSource(gl(true)).captured).toBe(false);
  });

  it('reads a bare canvas directly, until something captures it', () => {
    const c = canvas();
    const s = createCanvasSource(c);
    expect(s.captured).toBe(false);
    expect(s.frame()).toBe(c);
    s.capture();
    expect(s.captured).toBe(true);
  });

  it('copies nothing while no reader holds it', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = createCanvasSource(gl(false));
    s.capture();
    expect(made).toHaveLength(0);
    expect(s.frame()).toBeNull();
  });

  it('copies the whole backing store while held, replacing the last frame', () => {
    const c = canvas(64, 32);
    const s = createCanvasSource(gl(false, c));
    const release = s.retain();
    s.capture();
    expect(made[0]).toMatchObject({ width: 64, height: 32 });
    expect(made[0].ctx.globalCompositeOperation).toBe('copy');
    expect(made[0].ctx.drawImage).toHaveBeenCalledWith(c, 0, 0);
    expect(s.frame()).toBe(made[0]);
    release();
    s.capture();
    expect(made[0].ctx.drawImage).toHaveBeenCalledTimes(1);
  });

  it('asks for a redraw when the first reader arrives, and treats the old frame as stale', () => {
    const requestRedraw = vi.fn();
    const s = createCanvasSource(gl(false), { requestRedraw });
    const first = s.retain();
    expect(requestRedraw).toHaveBeenCalledTimes(1);
    s.capture();
    expect(s.frame()).not.toBeNull();
    // A second reader joining is not a first reader arriving.
    const second = s.retain();
    expect(requestRedraw).toHaveBeenCalledTimes(1);
    first();
    second();
    s.retain();
    expect(requestRedraw).toHaveBeenCalledTimes(2);
    expect(s.frame()).toBeNull();
  });

  it('asks for no redraw on a source read directly', () => {
    const requestRedraw = vi.fn();
    createCanvasSource(gl(true), { requestRedraw }).retain();
    expect(requestRedraw).not.toHaveBeenCalled();
  });

  it('still tells the frame subscribers after one that throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = createCanvasSource(gl(false));
    const fn = vi.fn();
    s.subscribeFrame(() => { throw new Error('boom'); });
    s.subscribeFrame(fn);
    s.retain();
    expect(() => s.capture()).not.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });

  it('notifies frame subscribers on each capture', () => {
    const s = createCanvasSource(gl(false));
    const fn = vi.fn();
    const off = s.subscribeFrame(fn);
    s.retain();
    s.capture();
    off();
    s.capture();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('warns once when a captured source is read for two seconds and never captured', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const s = createCanvasSource(gl(false));
    s.retain();
    for (let i = 0; i < 500; i++) s.frame();
    expect(warn).not.toHaveBeenCalled();
    clock.mockReturnValue(3000);
    for (let i = 0; i < 5; i++) s.frame();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('starts the missed-capture wait over when a capture lands', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    const s = createCanvasSource(gl(false));
    s.retain();
    s.frame();
    clock.mockReturnValue(1500);
    s.capture();
    s.retain()();
    clock.mockReturnValue(2500);
    s.frame();
    expect(warn).not.toHaveBeenCalled();
  });

  it('answers no frame once its last reader lets go, and drops the copy', () => {
    const s = createCanvasSource(gl(false));
    const release = s.retain();
    s.capture();
    expect(s.frame()).toBe(made[0]);
    release();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(s.frame()).toBeNull();
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
  });

  it('warns that a captured source read with no reader holding it must be retained', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = createCanvasSource(gl(false));
    s.capture();
    expect(s.frame()).toBeNull();
    s.frame();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/retain\(\)/);
    expect(String(warn.mock.calls[0][0])).not.toMatch(/nothing has called capture/);
  });

  it('holds no reader when requestRedraw throws on the first retain', () => {
    const requestRedraw = vi.fn((): void => { throw new Error('boom'); });
    const s = createCanvasSource(gl(false), { requestRedraw });
    expect(() => s.retain()).toThrow('boom');
    requestRedraw.mockImplementation(() => undefined);
    s.retain();
    expect(requestRedraw).toHaveBeenCalledTimes(2);
  });

  it('does not warn of a missing capture while captures find the canvas empty', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const c = canvas(0, 32);
    const s = createCanvasSource(gl(false, c));
    s.retain();
    s.capture();
    for (let t = 1000; t <= 5000; t += 500) {
      clock.mockReturnValue(t);
      expect(s.frame()).toBeNull();
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('answers no frame once a capture finds the canvas empty', () => {
    const c = canvas(64, 32);
    const s = createCanvasSource(gl(false, c));
    s.retain();
    s.capture();
    (c as { width: number; height: number }).width = 0;
    s.capture();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(s.frame()).toBeNull();
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
  });

  it('reads a backing-store pixel, and nothing off the canvas', () => {
    const s = createCanvasSource(canvas(200, 100));
    expect([...s.pixel({ x: 5.7, y: 3.2 })!]).toEqual([10, 20, 30, 255]);
    expect(made[0].ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 5, 3, 1, 1, 0, 0, 1, 1);
    expect(s.pixel({ x: 200, y: 0 })).toBeNull();
    expect(s.pixel({ x: -1, y: 0 })).toBeNull();
  });

  it('samples nothing at a point that is not a number', () => {
    // A browser's drawImage skips a NaN rect, so the probe would report the last pixel it held.
    const s = createCanvasSource(canvas(200, 100));
    expect(s.pixel({ x: NaN, y: 3 })).toBeNull();
    expect(s.pixel({ x: 3, y: NaN })).toBeNull();
  });

  it('samples nothing past the captured frame when the canvas has grown since', () => {
    // A browser's drawImage draws nothing from outside its source, so the probe would report the last pixel it held.
    const c = canvas(64, 32);
    const s = createCanvasSource(gl(false, c));
    s.retain();
    s.capture();
    (c as { width: number; height: number }).width = 200;
    (c as { width: number; height: number }).height = 100;
    expect(s.pixel({ x: 100, y: 50 })).toBeNull();
    expect([...s.pixel({ x: 10, y: 10 })!]).toEqual([10, 20, 30, 255]);
  });

  it('answers null for a pixel it is not allowed to read, as from a tainted canvas', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = createCanvasSource(canvas());
    s.pixel({ x: 1, y: 1 });
    made[0]!.ctx.getImageData = () => { throw new DOMException('tainted', 'SecurityError'); };
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    vi.spyOn(FakeOffscreen.prototype, 'getContext').mockImplementation(function (this: FakeOffscreen) {
      this.ctx.getImageData = () => { throw new DOMException('tainted', 'SecurityError'); };
      return this.ctx;
    });
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('reads the canvas again once it is clean, through a probe the taint never reached', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = createCanvasSource(canvas());
    s.pixel({ x: 1, y: 1 });
    made[0]!.ctx.getImageData = () => { throw new DOMException('tainted', 'SecurityError'); };
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    expect([...s.pixel({ x: 1, y: 1 })!]).toEqual([10, 20, 30, 255]);
  });

  it('copies the next capture into a fresh canvas once a read finds the last copy tainted', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = createCanvasSource(gl(false, canvas(64, 32)));
    s.retain();
    s.capture();
    const tainted = s.frame();
    s.pixel({ x: 1, y: 1 });
    made[1]!.ctx.getImageData = () => { throw new DOMException('tainted', 'SecurityError'); };
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    s.capture();
    expect(s.frame()).not.toBe(tainted);
    expect([...s.pixel({ x: 1, y: 1 })!]).toEqual([10, 20, 30, 255]);
  });

  it('makes one probe canvas, even when it gets no context', () => {
    vi.spyOn(FakeOffscreen.prototype, 'getContext').mockReturnValue(null as unknown as FakeCtx);
    const s = createCanvasSource(canvas());
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    expect(s.pixel({ x: 1, y: 1 })).toBeNull();
    expect(made).toHaveLength(1);
  });

  it('never calls getContext on the canvas it reads', () => {
    const c = canvas();
    const getContext = vi.fn(() => null);
    (c as unknown as { getContext: typeof getContext }).getContext = getContext;
    const s = createCanvasSource(c);
    s.retain();
    s.pixel({ x: 1, y: 1 });
    s.capture();
    expect(getContext).not.toHaveBeenCalled();
  });
});

describe('source geometry', () => {
  const box = { x: 10, y: 20, width: 100, height: 50 };
  const backing = { width: 200, height: 150 };

  it('copies the diameter-over-factor CSS px around the aim, in device px', () => {
    expect(sourceRegion({ x: 60, y: 45 }, 4, 40, box, backing)).toEqual({
      sx: 90,
      sy: 60,
      sw: 20,
      sh: 30,
    });
  });
});
