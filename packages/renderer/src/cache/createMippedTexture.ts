import type { GpuDevice, GpuTexture } from '../gpu/types';

/** A texture with its mipmaps built. One whose mipmaps fail is deleted before the error goes on, so a caller only
 *  ever holds a complete one. */
export function createMippedTexture(gpu: GpuDevice, ...args: Parameters<GpuDevice['createTexture']>): GpuTexture {
  const tex = gpu.createTexture(...args);
  try {
    gpu.generateMipmaps(tex);
  } catch (err) {
    gpu.deleteTexture(tex);
    throw err;
  }
  return tex;
}
