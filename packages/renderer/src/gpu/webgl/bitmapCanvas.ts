/**
 * WebGL uploads an `ImageBitmap` as it holds its texels and ignores
 * `UNPACK_PREMULTIPLY_ALPHA_WEBGL`, and nothing reports whether a bitmap holds
 * them straight (`premultiplyAlpha: 'none'`) or premultiplied. A 2D canvas
 * knows, and draws either kind premultiplied, and a canvas upload honors the
 * flag either way: so every bitmap goes through one.
 */
import type { GpuImageSource } from '../types';

type Scratch = OffscreenCanvas | HTMLCanvasElement;

let scratch: { canvas: Scratch; ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D } | null | undefined;

function scratchCanvas(): typeof scratch {
  if (scratch !== undefined) return scratch;
  const canvas: Scratch | null = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(1, 1)
    : typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const ctx = canvas?.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  scratch = canvas && ctx ? { canvas, ctx } : null;
  return scratch;
}

// Keep the scratch allocation within browser canvas area limits.
const TILE_SIDE = 4096;

export function withFlagHonoringSource(
  source: GpuImageSource, upload: (source: TexImageSource) => void,
  allocate: (width: number, height: number) => void,
  uploadTile: (source: Scratch, x: number, y: number) => void,
): void {
  const s = Object.prototype.toString.call(source) === '[object ImageBitmap]' ? scratchCanvas() : null;
  if (!s) {
    upload(source);
    return;
  }
  const bitmap = source as ImageBitmap;
  const { canvas, ctx } = s;
  const { width, height } = bitmap;
  try {
    if (width <= TILE_SIDE && height <= TILE_SIDE) {
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(bitmap, 0, 0);
      upload(canvas);
      return;
    }
    for (let y = 0; y < height; y += TILE_SIDE) {
      for (let x = 0; x < width; x += TILE_SIDE) {
        const w = Math.min(TILE_SIDE, width - x);
        const h = Math.min(TILE_SIDE, height - y);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(bitmap, x, y, w, h, 0, 0, w, h);
        if (x === 0 && y === 0) allocate(width, height);
        uploadTile(canvas, x, y);
      }
    }
  } finally {
    canvas.width = canvas.height = 1;
  }
}
