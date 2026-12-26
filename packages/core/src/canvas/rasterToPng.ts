import type { RasterImage } from './renderSceneToPixels';

/** Encode a raster as a PNG `Blob` — for download, upload, or the clipboard.
 *  Needs a 2D canvas: `OffscreenCanvas` where there is one, else the DOM's. A raster larger than the browser's 2D
 *  canvas holds rejects with an error naming its size, rather than encode a blank or truncated image. */
export async function rasterToPng(image: RasterImage): Promise<Blob> {
  const { width, height } = image;
  const tooLarge = (cause?: unknown) => new Error(
    `rasterToPng: a ${width} × ${height} image is larger than this browser's 2D canvas can encode — lower \`scale\``,
    cause === undefined ? undefined : { cause },
  );
  const noContext = () => new Error(
    `rasterToPng: no 2D context for a ${width} × ${height} image — none here, or the image is larger than a 2D canvas holds`,
  );
  let pixels: ImageData;
  try {
    pixels = new ImageData(new Uint8ClampedArray(image.data), width, height);
  } catch (cause) {
    throw tooLarge(cause);
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    let canvas: OffscreenCanvas;
    let ctx: OffscreenCanvasRenderingContext2D | null;
    try {
      canvas = new OffscreenCanvas(width, height);
      ctx = canvas.getContext('2d');
    } catch (cause) {
      throw tooLarge(cause);
    }
    if (!ctx) throw noContext();
    ctx.putImageData(pixels, 0, 0);
    try {
      return await canvas.convertToBlob({ type: 'image/png' });
    } catch (cause) {
      throw tooLarge(cause);
    }
  }
  if (typeof document === 'undefined') throw new Error('rasterToPng: no canvas in this environment');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw noContext();
  ctx.putImageData(pixels, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(tooLarge())), 'image/png');
  });
}
