import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GpuDevice } from './types';

const SAMPLING = { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' } as const;

function gl(): GpuDevice {
  const gpu = new WebGLDevice(createGLRecorder().gl);
  gpu.beginFrame();
  return gpu;
}

function wgpu(): GpuDevice {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
}

describe.each([['WebGL', gl], ['WebGPU', wgpu]] as const)('%s writeSubTexture', (_, open) => {
  it('throws for a patch running past the texture', () => {
    const gpu = open();
    const texture = gpu.createTexture('rgba8', SAMPLING, { width: 16, height: 16, data: null });
    expect(() => gpu.writeSubTexture(texture, 10, 0, 10, 10, new Uint8Array(400))).toThrow(RangeError);
    expect(() => gpu.writeSubTexture(texture, -1, 0, 1, 1, new Uint8Array(4))).toThrow(RangeError);
    gpu.writeSubTexture(texture, 6, 6, 10, 10, new Uint8Array(400));
  });

  it('throws for bytes shorter than the patch, counted in the texture\'s own texels', () => {
    const gpu = open();
    const rgba = gpu.createTexture('rgba8', SAMPLING, { width: 16, height: 16, data: null });
    const r8 = gpu.createTexture('r8', SAMPLING, { width: 16, height: 16, data: null });
    expect(() => gpu.writeSubTexture(rgba, 0, 0, 4, 4, new Uint8Array(63))).toThrow(RangeError);
    expect(() => gpu.writeSubTexture(r8, 0, 0, 4, 4, new Uint8Array(15))).toThrow(RangeError);
    gpu.writeSubTexture(r8, 0, 0, 4, 4, new Uint8Array(16));
  });
});
