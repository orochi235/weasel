import type { GpuImageSource, GpuTextureData } from './types';

/** The texels `data` holds across and down. */
export function textureSize(data: GpuTextureData): { width: number; height: number } {
  if (!('source' in data)) return { width: data.width, height: data.height };
  const source = data.source as GpuImageSource & { naturalWidth?: number; naturalHeight?: number };
  return { width: source.naturalWidth ?? source.width, height: source.naturalHeight ?? source.height };
}

/** How many levels a full mip chain of a `width × height` texture has, down to 1×1. */
export function fullMipLevels(width: number, height: number): number {
  return Math.floor(Math.log2(Math.max(1, width, height))) + 1;
}

/** The texels a `width × height` texture's first `levels` mip levels hold together. */
export function mipChainTexels(width: number, height: number, levels: number): number {
  let texels = width * height;
  for (let level = 1; level < levels; level++) texels += Math.max(1, width >> level) * Math.max(1, height >> level);
  return texels;
}
