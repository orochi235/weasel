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

describe('WebGL render target allocation', () => {
  it.each([[2, false, 4], [2, true, 8], [16, true, 8]])(
    'allocates a shared supported count for %i requested samples with stencil %s',
    (samples, stencil, allocated) => {
      const { gl, calls } = createGLRecorder();
      gl.getInternalformatParameter = (_, format) =>
        new Int32Array(format === gl.RGBA8 ? [8, 4] : [8, 2]);
      gl.getRenderbufferParameter = () => allocated;
      const target = new WebGLDevice(gl).createTarget({ width: 4, height: 4, samples, stencil });
      const allocations = calls.filter(({ name }) => name === 'renderbufferStorageMultisample');
      expect(allocations.map(({ args }) => args[1])).toEqual(stencil ? [allocated, allocated] : [allocated]);
      expect(target.samples).toBe(allocated);
      expect(target.bytes).toBe(4 * 4 * allocated * (stencil ? 8 : 4));
    },
  );

  it('reports the sample count returned by the allocated renderbuffer', () => {
    const { gl } = createGLRecorder();
    gl.getRenderbufferParameter = () => 4;
    const target = new WebGLDevice(gl).createTarget({ width: 4, height: 4, samples: 2 });
    expect(target.samples).toBe(4);
    expect(target.bytes).toBe(4 * 4 * 4 * 4);
  });

  it('counts each attachment at the samples it was given', () => {
    const { gl } = createGLRecorder();
    const given = [4, 8];
    gl.getRenderbufferParameter = () => given.shift();
    const target = new WebGLDevice(gl).createTarget({ width: 4, height: 4, samples: 2, stencil: true });
    expect(target.samples).toBe(4);
    expect(target.bytes).toBe(4 * 4 * (4 + 8) * 4);
  });

  it('releases every attachment when a framebuffer is incomplete', () => {
    const { gl, calls } = createGLRecorder();
    gl.checkFramebufferStatus = () => 0x8cd6;
    const gpu = new WebGLDevice(gl);
    expect(() => gpu.createTarget({ width: 4, height: 4, ids: true, stencil: true })).toThrow(/incomplete framebuffer/);
    const names = calls.map(({ name }) => name);
    expect(names.filter((name) => name === 'deleteTexture')).toHaveLength(2);
    expect(names).toContain('deleteRenderbuffer');
    expect(names).toContain('deleteFramebuffer');
    expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBeNull();
  });

  it('allows target creation while the context is lost', () => {
    const { gl } = createGLRecorder();
    gl.checkFramebufferStatus = () => 0;
    gl.isContextLost = () => true;
    expect(() => new WebGLDevice(gl).createTarget({ width: 4, height: 4 })).not.toThrow();
  });
});
