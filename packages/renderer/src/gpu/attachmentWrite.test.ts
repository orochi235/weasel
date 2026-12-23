/** A target's attachments keep its size: a whole-image write may refill one, never resize it. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GpuDevice } from './types';

const devices: [string, () => GpuDevice][] = [
  ['WebGL', () => {
    const gpu = new WebGLDevice(createGLRecorder().gl);
    gpu.beginFrame();
    return gpu;
  }],
  ['WebGPU', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  }],
];

describe.each(devices)('a %s target\'s attachment written whole', (_, open) => {
  it('refuses a write at another size before changing anything', () => {
    const gpu = open();
    const target = gpu.createTarget({ width: 64, height: 64, stencil: true, ids: true });
    for (const texture of [target.color!, target.ids!]) {
      expect(() => gpu.writeTexture(texture, { width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) })).toThrow(RangeError);
      const { width, height } = texture as unknown as { width: number; height: number };
      expect([width, height]).toEqual([64, 64]);
    }
  });

  it('takes a write at its own size', () => {
    const gpu = open();
    const target = gpu.createTarget({ width: 8, height: 8 });
    expect(() => gpu.writeTexture(target.color!, { width: 8, height: 8, data: null })).not.toThrow();
  });
});
