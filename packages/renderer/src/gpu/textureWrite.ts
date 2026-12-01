import type { GpuTextureFormat } from './types';

/** Bytes per texel of each format. */
export const TEXEL_BYTES: Readonly<Record<GpuTextureFormat, number>> = { rgba8: 4, r8: 1 };

/** Throw for a patch of `width × height` texels at `x, y` that runs past a `size` texture or past `data`, which
 *  either backend drops with an error. */
export function checkTextureWrite(
  size: { readonly width: number; readonly height: number }, format: GpuTextureFormat,
  x: number, y: number, width: number, height: number, data: ArrayBufferView,
): void {
  if (x < 0 || y < 0 || width < 0 || height < 0 || x + width > size.width || y + height > size.height) {
    throw new RangeError(
      `weasel: a texture write covers ${width}×${height} at ${x}, ${y}, past the texture's ${size.width}×${size.height}`);
  }
  const needed = width * height * TEXEL_BYTES[format];
  if (data.byteLength < needed) {
    throw new RangeError(`weasel: a ${width}×${height} ${format} texture write needs ${needed} bytes, given ${data.byteLength}`);
  }
}
