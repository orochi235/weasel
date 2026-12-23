import type { GpuTextureData, GpuTextureFormat } from './types';

/** Bytes per texel of each format. */
export const TEXEL_BYTES: Readonly<Record<GpuTextureFormat, number>> = { rgba8: 4, r8: 1 };

/** Throw for a patch of `width × height` texels at `x, y` that runs past a `size` texture or past `data`, which
 *  either backend drops with an error. */
export function checkTextureWrite(
  size: { readonly width: number; readonly height: number }, format: GpuTextureFormat,
  x: number, y: number, width: number, height: number, data: ArrayBufferView,
): Uint8Array<ArrayBufferLike> {
  if (x < 0 || y < 0 || width < 0 || height < 0 || x + width > size.width || y + height > size.height) {
    throw new RangeError(
      `weasel: a texture write covers ${width}×${height} at ${x}, ${y}, past the texture's ${size.width}×${size.height}`);
  }
  return packedTextureBytes(format, width, height, data);
}

export function packedTextureBytes(
  format: GpuTextureFormat, width: number, height: number, data: ArrayBufferView,
): Uint8Array<ArrayBufferLike> {
  const needed = width * height * TEXEL_BYTES[format];
  if (data.byteLength < needed) {
    throw new RangeError(`weasel: a ${width}×${height} ${format} texture write needs ${needed} bytes, given ${data.byteLength}`);
  }
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

export function normalizedTextureData(format: GpuTextureFormat, data: GpuTextureData): GpuTextureData {
  if ('source' in data || data.data === null) return data;
  return { ...data, data: packedTextureBytes(format, data.width, data.height, data.data) };
}

/** Throw for a whole-image write that would resize a target's attachment, which the target's other attachments,
 *  its size, and its passes' viewports would no longer match. */
export function checkAttachmentWrite(
  texture: { readonly attachment: boolean; readonly width: number; readonly height: number }, width: number, height: number,
): void {
  if (!texture.attachment || (width === texture.width && height === texture.height)) return;
  throw new RangeError(
    `weasel: a texture write of ${width}×${height} would resize a ${texture.width}×${texture.height} target's attachment; make a target of that size instead`);
}
