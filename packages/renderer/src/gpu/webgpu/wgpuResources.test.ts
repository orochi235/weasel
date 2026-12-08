import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';
import { WebGPUDevice } from './WebGPUDevice';
import type { WgpuTexture } from './wgpuResources';

const SAMPLING = { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' } as const;

/** A device whose image copies throw, as a tainted image's does. */
function tainted() {
  const fake = fakeGpuDevice();
  fake.device.queue.copyExternalImageToTexture = () => { throw new DOMException('tainted', 'SecurityError'); };
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const flush = () => {
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.endPass();
  };
  return { fake, gpu, flush };
}

const image = (side: number) => ({ source: { width: side, height: side } as ImageData, premultiply: true });

describe('a WebGPU texture upload that throws', () => {
  it('destroys the texture it made for a first upload at once', () => {
    const { fake, gpu } = tainted();
    expect(() => gpu.createTexture('rgba8', SAMPLING, image(8))).toThrow('tainted');
    expect(fake.textures.filter((t) => t.label === 'rgba8 8x8').map((t) => t.destroyed)).toEqual([true]);
  });

  it('keeps the image a resizing write would have replaced', () => {
    const { fake, gpu, flush } = tainted();
    const texture = gpu.createTexture('rgba8', SAMPLING, { width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) }) as WgpuTexture;
    const was = texture.gpu;
    expect(() => gpu.writeTexture(texture, image(64))).toThrow('tainted');
    flush();
    expect([texture.gpu === was, texture.width, texture.height]).toEqual([true, 32, 32]);
    const destroyed = (label: string) => fake.textures.filter((t) => t.label === label).map((t) => t.destroyed);
    expect([destroyed('rgba8 32x32'), destroyed('rgba8 64x64')]).toEqual([[false], [true]]);
  });
});
