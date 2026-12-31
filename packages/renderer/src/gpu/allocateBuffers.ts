import type { GpuBuffer, GpuDevice } from './types';

type Allocate = <K extends GpuBuffer['kind']>(
  kind: K, data: ArrayBufferView | number, usage: 'static' | 'dynamic',
) => GpuBuffer<K>;

/** Transfer the buffers to the result on success, or release them if construction fails. */
export function allocateBuffers<T>(gpu: GpuDevice, construct: (allocate: Allocate) => T): T {
  const buffers: GpuBuffer[] = [];
  try {
    return construct((kind, data, usage) => {
      const buffer = gpu.createBuffer(kind, data, usage);
      buffers.push(buffer);
      return buffer;
    });
  } catch (error) {
    for (const buffer of buffers) gpu.deleteBuffer(buffer);
    throw error;
  }
}
