import { describe, it, expect, vi } from 'vitest';
import { createCanvasReader, devicePointOnCanvas, readGl, regionAround, regionOnCanvas } from './readback';

const core = vi.hoisted(() => ({
  backend: 'webgl2' as 'webgl2' | 'webgpu' | undefined,
  reads: [] as unknown[],
  /** When set, each read waits for the test to settle it. */
  held: null as Array<() => void> | null,
}));
vi.mock('../backend/canvasBackend', () => ({ canvasPaintsWith: () => core.backend }));
vi.mock('./readCanvasPixels', () => ({
  readCanvasPixels: (_c: unknown, rect: { x: number; width: number; height: number }) => {
    core.reads.push(rect);
    const bytes = new Uint8Array(rect.width * rect.height * 4);
    for (let i = 0; i < bytes.length; i += 4) bytes.set([i / 4 + rect.x, 10, 20, 255], i);
    if (!core.held) return Promise.resolve(bytes);
    const held = core.held;
    return new Promise<Uint8Array>((r) => held.push(() => r(bytes)));
  },
}));

describe('regionAround', () => {
  it('centers the region on the pointer, in device pixels', () => {
    // device center = (200, 100); region 40x20 → (180, 90)
    expect(regionAround({ x: 0, y: 0, width: 800, height: 600 }, { x: 100, y: 50 }, { x: 2, y: 2 }, 40, 20))
      .toEqual({ x: 180, y: 90, width: 40, height: 20 });
  });

  it('clamps the region to the drawing buffer', () => {
    expect(regionAround({ x: 0, y: 0, width: 800, height: 600 }, { x: 0, y: 0 }, { x: 1, y: 1 }, 40, 20))
      .toMatchObject({ x: 0, y: 0 });
  });

  it('offsets the region by the target rect and clamps inside it', () => {
    const pane = { x: 420, y: 20, width: 380, height: 360 };
    // center (520, 70) → (500, 60)
    expect(regionAround(pane, { x: 100, y: 50 }, { x: 1, y: 1 }, 40, 20)).toMatchObject({ x: 500, y: 60 });
    // pinned to the pane's far corner
    expect(regionAround(pane, { x: 370, y: 355 }, { x: 1, y: 1 }, 40, 20)).toMatchObject({ x: 760, y: 360 });
  });

  it('cuts a region larger than the target down to it', () => {
    const tile = { x: 100, y: 0, width: 20, height: 600 };
    expect(regionAround(tile, { x: 10, y: 50 }, { x: 1, y: 1 }, 32, 32)).toEqual({ x: 100, y: 34, width: 20, height: 32 });
  });
});

describe('regionOnCanvas', () => {
  const canvasOf = (css: [number, number], buffer: [number, number]) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = buffer;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: css[0], height: css[1] }) as DOMRect;
    return canvas;
  };

  it("measures each axis by the buffer's own density along it", () => {
    const canvas = canvasOf([300, 200], [600, 300]);
    const asked: number[] = [];
    const size = (n: number) => (d: number) => { asked.push(d); return n; };
    expect(regionOnCanvas(canvas, undefined, { x: 100, y: 150 }, size(10), size(10))).toEqual({ x: 195, y: 220, width: 10, height: 10 });
    expect(asked).toEqual([2, 1.5]);
    expect(regionOnCanvas(canvas, { x: 0, y: 100, width: 300, height: 20 }, { x: 0, y: 0 }, size(1000), size(1000)))
      .toEqual({ x: 0, y: 150, width: 600, height: 30 });
  });

  it('ends a panel where its neighbor starts, and never past the buffer', () => {
    const canvas = canvasOf([100, 100], [150, 150]);
    const all = () => 1000;
    const of = (x: number, width: number) => regionOnCanvas(canvas, { x, y: 0, width, height: 100 }, { x: 0, y: 0 }, all, all);
    expect(of(1, 99)).toMatchObject({ x: 2, width: 148 });
    expect(of(0, 1)).toMatchObject({ x: 0, width: 2 });
    expect(of(100, 20)).toBeNull();
  });

  it('rounds a point once, from its CSS coordinate, at a fractional density', () => {
    const canvas = canvasOf([100, 100], [150, 150]);
    const one = () => 1;
    // CSS x = 1 + 1 = 2 is device x = 3, not round(1.5) + round(1.5) = 4.
    expect(regionOnCanvas(canvas, { x: 1, y: 0, width: 50, height: 50 }, { x: 1, y: 0 }, one, one)).toEqual({ x: 3, y: 0, width: 1, height: 1 });
    expect(devicePointOnCanvas({ x: 1, y: 0 }, { x: 1, y: 0 }, { x: 1.5, y: 1.5 })).toEqual({ x: 3, y: 0 });
    expect(devicePointOnCanvas(undefined, { x: 2, y: 2 }, { x: 1.5, y: 1.5 })).toEqual({ x: 3, y: 3 });
  });

  it('answers the pixel holding a point, up to the last half pixel of the right and bottom edges', () => {
    const one = () => 1;
    const canvas = canvasOf([400, 300], [400, 300]);
    expect(regionOnCanvas(canvas, undefined, { x: 399.75, y: 299.75 }, one, one)).toEqual({ x: 399, y: 299, width: 1, height: 1 });
    expect(devicePointOnCanvas(undefined, { x: 399.75, y: 299.75 }, { x: 1, y: 1 })).toEqual({ x: 399, y: 299 });
    expect(devicePointOnCanvas(undefined, { x: 10.75, y: 10.25 }, { x: 1, y: 1 })).toEqual({ x: 10, y: 10 });
    const pane = { x: 100, y: 50, width: 200, height: 100 };
    expect(devicePointOnCanvas(pane, { x: 199.75, y: 99.75 }, { x: 1, y: 1 })).toEqual({ x: 299, y: 149 });
    expect(devicePointOnCanvas(pane, { x: 200, y: 100 }, { x: 1, y: 1 })).toEqual({ x: 300, y: 150 });
  });

  it('holds a point inside a region to its own pixels where a fractional density rounds its edges', () => {
    const one = () => 1;
    const canvas = canvasOf([100, 100], [150, 150]);
    // Device px 1.5 to 73.5, whose edges round to 2 and 74.
    const pane = { x: 1, y: 1, width: 48, height: 48 };
    const density = { x: 1.5, y: 1.5 };
    for (const [at, pixel] of [[0, 2], [47.9, 73]] as const) {
      expect(devicePointOnCanvas(pane, { x: at, y: at }, density)).toEqual({ x: pixel, y: pixel });
      expect(regionOnCanvas(canvas, pane, { x: at, y: at }, one, one)).toEqual({ x: pixel, y: pixel, width: 1, height: 1 });
    }
    // Ends at device px 61.25, so its last quarter pixel is the next region's.
    expect(devicePointOnCanvas({ x: 0, y: 0, width: 49, height: 49 }, { x: 48.9, y: 48.9 }, { x: 1.25, y: 1.25 })).toEqual({ x: 60, y: 60 });
  });
});

describe('readGl', () => {
  it('reads from the bottom-left origin and flips the rows back to top-down', () => {
    const calls: number[][] = [];
    const packBuffer = {};
    let bound: unknown = packBuffer;
    const pack = new Map([[1, 8], [2, 9], [3, 2], [4, 3]]);
    const gl = {
      RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      PACK_ALIGNMENT: 1, PACK_ROW_LENGTH: 2, PACK_SKIP_ROWS: 3, PACK_SKIP_PIXELS: 4,
      PIXEL_PACK_BUFFER_BINDING: 5,
      getParameter: (key: number) => key === 5 ? bound : pack.get(key),
      bindBuffer: (_target: number, buffer: unknown) => { bound = buffer; },
      pixelStorei: (key: number, value: number) => { pack.set(key, value); },
      readPixels: (x: number, y: number, w: number, h: number, _f: number, _t: number, buf: Uint8Array) => {
        expect(bound).toBeNull();
        expect([...pack.values()]).toEqual([4, 0, 0, 0]);
        calls.push([x, y, w, h]);
        // GL row 0 (bottom) red; GL row h-1 (top) blue.
        for (let row = 0; row < h; row++) {
          for (let col = 0; col < w; col++) {
            const i = (row * w + col) * 4;
            buf[i] = row === 0 ? 255 : 0;
            buf[i + 2] = row === h - 1 ? 255 : 0;
            buf[i + 3] = 255;
          }
        }
      },
    } as unknown as WebGL2RenderingContext;
    const img = readGl(gl, 600, { x: 180, y: 90, width: 2, height: 2 });
    expect(bound).toBe(packBuffer);
    expect([...pack.values()]).toEqual([8, 9, 2, 3]);
    expect(calls[0]).toEqual([180, 600 - 90 - 2, 2, 2]);
    // ImageData row 0 must be GL row h-1 → blue.
    expect(img.data[2]).toBe(255);
    expect(img.data[0]).toBe(0);
  });
});

describe('createCanvasReader on WebGPU', () => {
  it('reads a region back asynchronously, and answers a pixel inside it from that read', async () => {
    core.backend = 'webgpu';
    const reader = createCanvasReader(document.createElement('canvas'));
    expect(reader.pixel({ x: 11, y: 21, width: 1, height: 1 })).toBeNull();
    const region = reader.region({ x: 10, y: 20, width: 3, height: 2 });
    expect(region).toBeInstanceOf(Promise);
    const data = await region!;
    expect([data.width, data.height]).toEqual([3, 2]);
    // (11, 21) is the region's fifth pixel: row 1, column 1.
    expect(Array.from(reader.pixel({ x: 11, y: 21, width: 1, height: 1 })!)).toEqual([14, 10, 20, 255]);
    expect(reader.pixel({ x: 13, y: 21, width: 1, height: 1 })).toBeNull();
    expect(core.reads).toEqual([{ x: 10, y: 20, width: 3, height: 2 }]);
    core.backend = 'webgl2';
  });
});

describe('createCanvasReader on WebGPU, reads settling out of order', () => {
  it('keeps the later read when an earlier one settles after it', async () => {
    core.backend = 'webgpu';
    core.held = [];
    const reader = createCanvasReader(document.createElement('canvas'));
    const first = reader.region({ x: 0, y: 0, width: 4, height: 4 });
    const second = reader.region({ x: 100, y: 0, width: 4, height: 4 });
    const [settleFirst, settleSecond] = core.held;
    settleSecond!();
    await second;
    settleFirst!();
    await first;
    expect(reader.pixel({ x: 1, y: 0, width: 1, height: 1 })).toBeNull();
    expect(reader.pixel({ x: 101, y: 0, width: 1, height: 1 })?.[0]).toBe(101);
    core.held = null;
    core.backend = 'webgl2';
  });
});

describe('createCanvasReader on WebGL', () => {
  it("places the read by the drawing buffer's height, not the canvas's", () => {
    const calls: number[][] = [];
    const gl = {
      RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, drawingBufferHeight: 400,
      getParameter: () => null, bindBuffer: () => {}, pixelStorei: () => {},
      readPixels: (x: number, y: number, w: number, h: number) => { calls.push([x, y, w, h]); },
    };
    const canvas = document.createElement('canvas');
    canvas.height = 600;
    vi.spyOn(canvas, 'getContext').mockReturnValue(gl as never);
    createCanvasReader(canvas).region({ x: 0, y: 10, width: 2, height: 2 });
    expect(calls[0]).toEqual([0, 400 - 10 - 2, 2, 2]);
  });
});

describe('createCanvasReader before the canvas has a renderer', () => {
  it('answers null without opening a context, so the renderer still gets the kind it asks for', () => {
    core.backend = undefined;
    const canvas = document.createElement('canvas');
    const getContext = vi.spyOn(canvas, 'getContext');
    const reader = createCanvasReader(canvas);
    expect(reader.region({ x: 0, y: 0, width: 2, height: 2 })).toBeNull();
    expect(reader.pixel({ x: 0, y: 0, width: 1, height: 1 })).toBeNull();
    expect(getContext).not.toHaveBeenCalled();
    core.backend = 'webgl2';
  });
});
