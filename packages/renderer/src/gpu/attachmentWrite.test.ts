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

  it.each([[0, 8], [8, 0]])('of a %i×%i target takes a write at the target\'s size, and refuses one at its padded storage\'s', (width, height) => {
    const gpu = open();
    const target = gpu.createTarget({ width, height, ids: true });
    const bytesBefore = target.bytes;
    for (const texture of [target.color!, target.ids!]) {
      expect(() => gpu.writeTexture(texture, { width, height, data: null })).not.toThrow();
      expect(() => gpu.writeTexture(texture, { width: Math.max(1, width), height: Math.max(1, height), data: null })).toThrow(RangeError);
      const size = texture as unknown as { width: number; height: number };
      expect([size.width, size.height]).toEqual([width, height]);
    }
    expect(target.bytes).toBe(bytesBefore);
  });
});

describe('a WebGL zero-area target\'s attachment written whole', () => {
  it('uploads nothing, keeping the padded storage its framebuffer needs', () => {
    const rec = createGLRecorder();
    const gpu = new WebGLDevice(rec.gl);
    gpu.beginFrame();
    const target = gpu.createTarget({ width: 0, height: 8 });
    rec.reset();
    gpu.writeTexture(target.color!, { width: 0, height: 8, data: null });
    expect(rec.calls.filter((c) => c.name === 'texImage2D')).toEqual([]);
  });
});
