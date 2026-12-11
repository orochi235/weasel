import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@weasel-js/core', () => ({
  createCanvasReader: () => ({ region: () => inFlight, pixel: () => null }),
  regionOnCanvas: () => ({ x: 0, y: 0, width: 1, height: 1 }),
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

  it('places a crop clamped at the canvas edge so the aimed-at pixel stays in the middle of the lens', () => {
    // A 40-px crop asked for around x = 3 reads x = 0..40; only 0..23 of it was asked for, and it fills the lens from 17/40.
    const p = placementFor({ x: 0, y: 100, width: 40, height: 40 }, { x: 3, y: 120 }, 40, 40);
    expect(p.source).toEqual({ x: 0, y: 0, width: 23, height: 40 });
    expect(p.at).toEqual({ x: 17 / 40, y: 0, width: 23 / 40, height: 1 });
    const unclamped = placementFor({ x: 80, y: 100, width: 40, height: 40 }, { x: 100, y: 120 }, 40, 40);
    expect(unclamped).toEqual({ source: { x: 0, y: 0, width: 40, height: 40 }, at: { x: 0, y: 0, width: 1, height: 1 } });
  });
});
