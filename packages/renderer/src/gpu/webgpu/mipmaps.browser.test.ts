/** What WebGPU's `generateMipmaps` writes into a level, read back from the texture. */
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parityDevice, releaseDevice, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import type { GpuDevice } from '../types';
import { BufferUsage, MapMode } from './flags';
import { openWebGPU } from './openWebGPU';
import type { WgpuTexture } from './wgpuResources';

const SAMPLING = { min: 'linear', mag: 'linear', mipmap: true, wrapS: 'clamp', wrapT: 'clamp' } as const;

let gpu: GPUDevice;
let device: GpuDevice;

afterAll(() => releaseDevice());
beforeEach(requireGpu);
beforeEach(async () => {
  gpu = await parityDevice();
  device = openWebGPU({ device: gpu, canvas: document.createElement('canvas'), antialias: false }).device;
});
afterEach(() => device.dispose?.());

/** The one texel of `texture`'s level `level`, once what the device has encoded is submitted. */
async function texelAt(texture: WgpuTexture, level: number): Promise<number[]> {
  device.beginPass({ target: null, viewport: { x: 0, y: 0, width: 1, height: 1 } });
  device.endPass();
  const buffer = gpu.createBuffer({ size: 256, usage: BufferUsage.COPY_DST | BufferUsage.MAP_READ });
  const encoder = gpu.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture: texture.gpu, mipLevel: level }, { buffer, bytesPerRow: 256 }, [1, 1]);
  gpu.queue.submit([encoder.finish()]);
  await buffer.mapAsync(MapMode.READ);
  const px = Array.from(new Uint8Array(buffer.getMappedRange(0, 4)));
  buffer.destroy();
  return px;
}

function expectNear(got: number[], want: number[]): void {
  got.forEach((channel, i) => {
    expect(Math.abs(channel - want[i]), `[${got}], wanted [${want}]`).toBeLessThanOrEqual(1);
  });
}

describe('WebGPU mipmaps of an odd-sized texture', () => {
  it('average all three texels a 3-to-1 reduction covers', async () => {
    const data = new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 255, 255]);
    const texture = device.createTexture('rgba8', SAMPLING, { width: 3, height: 1, data }) as WgpuTexture;
    device.generateMipmaps(texture);
    expectNear(await texelAt(texture, 1), [85, 0, 85, 170]);
  });

  it('average all nine texels a 3×3-to-1 reduction covers', async () => {
    const data = new Uint8Array(9 * 4).fill(255);
    data.fill(0, 4 * 4, 5 * 4);
    const texture = device.createTexture('rgba8', SAMPLING, { width: 3, height: 3, data }) as WgpuTexture;
    device.generateMipmaps(texture);
    expectNear(await texelAt(texture, 1), [227, 227, 227, 227]);
  });
});
