import type { DrawCommand } from '@weasel-js/core/renderer';
import type { HudContentCtx } from '../widget';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@weasel-js/core', () => ({
  createCanvasReader: () => ({ region: () => inFlight, pixel: () => null }),
  devicePointOnCanvas: () => ({ x: 0, y: 0 }),
  regionOnCanvas: (_canvas: unknown, _surface: unknown, _at: unknown, width: (dpr: number) => number, height: (dpr: number) => number) => {
    width(1);
    height(1);
    return { x: 0, y: 0, width: 1, height: 1 };
  },
}));

let inFlight: Promise<ImageData>;
const { createPixelReadback, placementFor } = await import('./pixelReadback');

afterEach(() => vi.unstubAllGlobals());

describe('pixel readback', () => {
  it('stays quiet when a read in flight fails after it is disposed', async () => {
    let reject!: (e: unknown) => void;
    inFlight = new Promise((_, r) => { reject = r; });
    vi.stubGlobal('createImageBitmap', vi.fn());
    const settled = vi.fn();
    const pixels = createPixelReadback(document.createElement('canvas'), () => undefined, settled);
    pixels.land();
    pixels.read({ x: 0, y: 0 }, 10, 10, 2);
    pixels.dispose();
    reject(new Error('context lost'));
    await new Promise((r) => setTimeout(r, 0));
    expect(settled).not.toHaveBeenCalled();
  });

  it('picks only drawn texels and clears the crop if the replacement fails', async () => {
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    const makeBitmap = vi.fn<(data: ImageData) => Promise<ImageBitmap>>().mockResolvedValueOnce(bitmap);
    makeBitmap.mockRejectedValueOnce(new Error('bitmap conversion failed'));
    vi.stubGlobal('createImageBitmap', makeBitmap);
    inFlight = Promise.resolve(new ImageData(new Uint8ClampedArray([128, 0, 0, 128]), 1, 1));
    const pixels = createPixelReadback(document.createElement('canvas'), () => undefined, vi.fn());
    const frame = { rect: { x: 0, y: 0, width: 40, height: 40 } } as HudContentCtx;
    const backdrop: DrawCommand = { kind: 'path', path: { kind: 'rect', ...frame.rect } };
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    pixels.land();
    pixels.read({ x: 0, y: 0 }, 40, 40, 10);
    await settle();
    expect(Array.from(makeBitmap.mock.calls[0]![0].data)).toEqual([255, 0, 0, 128]);
    expect(pixels.draw(frame, backdrop)).toHaveLength(2);
    expect(pixels.pick({ x: 0.65, y: 0.65 })).toBe('#ff0000');
    expect(pixels.pick({ x: 0.45, y: 0.65 })).toBeNull();

    pixels.read({ x: 0, y: 0 }, 40, 40, 10);
    await settle();
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(pixels.draw(frame, backdrop)).toEqual([backdrop]);
    expect(pixels.pick({ x: 0.65, y: 0.65 })).toBeNull();
    pixels.dispose();
  });

  it('places a crop clamped at the canvas edge so the aimed-at pixel stays in the middle of the lens', () => {
    // A 40-px crop asked for around x = 3 reads x = 0..40; only 0..23 of it was asked for, and it fills the lens from 17/40.
    const p = placementFor({ x: 0, y: 100, width: 40, height: 40 }, { x: 3, y: 120 }, 40, 40);
    expect(p.source).toEqual({ x: 0, y: 0, width: 23, height: 40 });
    expect(p.at).toEqual({ x: 17 / 40, y: 0, width: 23 / 40, height: 1 });
    const unclamped = placementFor({ x: 80, y: 100, width: 40, height: 40 }, { x: 100, y: 120 }, 40, 40);
    expect(unclamped).toEqual({ source: { x: 0, y: 0, width: 40, height: 40 }, at: { x: 0, y: 0, width: 1, height: 1 } });
  });
});
