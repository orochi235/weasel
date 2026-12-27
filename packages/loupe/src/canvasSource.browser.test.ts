import { afterEach, expect, it, vi } from 'vitest';
import { createCanvasSource } from './canvasSource';

afterEach(() => { vi.restoreAllMocks(); });

/** An image that taints any canvas it is drawn on, as another origin's does: an SVG holding HTML, from a blob. */
async function taintingImage(): Promise<HTMLImageElement> {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/>' +
    '<foreignObject width="8" height="8"><p xmlns="http://www.w3.org/1999/xhtml">x</p></foreignObject></svg>';
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return img;
}

it.each([true, false])('reads a capture of clean artwork after one of a tainted canvas (taint read: %s)', async (read) => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(await taintingImage(), 0, 0);
  expect(() => ctx.getImageData(0, 0, 1, 1)).toThrow();

  const source = createCanvasSource(canvas);
  const release = source.retain();
  source.capture();
  if (read) expect(source.pixel({ x: 1, y: 1 })).toBeNull();

  canvas.width = 8;
  ctx.fillStyle = '#336699';
  ctx.fillRect(0, 0, 4, 8);
  source.capture();
  expect([...source.pixel({ x: 1, y: 1 })!]).toEqual([0x33, 0x66, 0x99, 255]);
  expect([...source.pixel({ x: 6, y: 1 })!]).toEqual([0, 0, 0, 0]);
  release();
});
