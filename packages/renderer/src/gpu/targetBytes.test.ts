/** A render target's `bytes` counts every mip level its textures hold, the same on both backends. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GpuDevice } from './types';

function webgl(): GpuDevice {
  const gpu = new WebGLDevice(createGLRecorder().gl);
  gpu.beginFrame();
  return gpu;
}

function webgpu(): GpuDevice {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
}

// 16×8, then 8×4, 4×2, 2×1, 1×1.
const CHAIN_TEXELS = 128 + 32 + 8 + 2 + 1;

describe('a mipmapped render target', () => {
  it.each([['WebGL', webgl], ['WebGPU', webgpu]])('on %s counts every level of its color and ids', (_, make) => {
    const gpu = make();
    const target = gpu.createTarget({ width: 16, height: 8, filter: 'linear', ids: true });
    expect(target.bytes).toBe(16 * 8 * 8);
    gpu.generateMipmaps(target.color!);
    expect(target.bytes).toBe(CHAIN_TEXELS * 4 + 16 * 8 * 4);
  });
});
