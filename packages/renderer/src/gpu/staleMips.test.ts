/** A write over a mipmapped texture leaves levels past 0 holding the old image, so sampling drops back to level 0. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GlTexture } from './webgl/glResources';
import type { WgpuTexture } from './webgpu/wgpuResources';
import type { GpuDevice, GpuTexture } from './types';

const SAMPLING = { min: 'linear', mag: 'linear', mipmap: true, wrapS: 'clamp', wrapT: 'clamp' } as const;
const image = () => ({ width: 8, height: 8, data: new Uint8Array(256) });

const writes: [string, (gpu: GpuDevice, texture: GpuTexture) => void][] = [
  ['the whole image at the same size', (gpu, t) => gpu.writeTexture(t, image())],
  ['a patch', (gpu, t) => gpu.writeSubTexture(t, 0, 0, 2, 2, new Uint8Array(16))],
];

describe.each(writes)('after writing %s over a mipmapped texture', (_, write) => {
  it('WebGL samples level 0 alone until mipmaps are generated again', () => {
    const rec = createGLRecorder();
    const gpu = new WebGLDevice(rec.gl);
    gpu.beginFrame();
    const gl = rec.gl;
    const texture = gpu.createTexture('rgba8', SAMPLING, image()) as GlTexture;
    gpu.generateMipmaps(texture);
    const maxLevel = () => rec.calls.filter((c) => c.name === 'texParameteri' && c.args[1] === gl.TEXTURE_MAX_LEVEL)
      .map((c) => c.args[2]);
    rec.reset();
    write(gpu, texture);
    expect(maxLevel()).toEqual([0]);
    expect(texture.mipmapped).toBe(false);
    gpu.generateMipmaps(texture);
    expect(maxLevel()).toEqual([0, 1000]);
  });

  it('WebGPU samples level 0 alone until mipmaps are generated again', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const texture = gpu.createTexture('rgba8', SAMPLING, image()) as WgpuTexture;
    gpu.generateMipmaps(texture);
    expect(texture.mipmapped).toBe(true);
    const views: unknown[] = [];
    const made = texture.gpu.createView.bind(texture.gpu);
    texture.gpu.createView = (desc?: GPUTextureViewDescriptor) => { views.push(desc); return made(desc); };
    const version = texture.version;
    write(gpu, texture);
    expect(views).toEqual([{ mipLevelCount: 1 }]);
    expect(texture.mipmapped).toBe(false);
    expect(texture.version).toBeGreaterThan(version);
    gpu.generateMipmaps(texture);
    expect(views.at(-1)).toBeUndefined();
    expect(texture.mipmapped).toBe(true);
  });
});

describe('after a patch of no texels over a mipmapped texture', () => {
  it('both backends keep sampling every level', () => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    for (const device of [gl, gpu] as GpuDevice[]) {
      const texture = device.createTexture('rgba8', SAMPLING, image()) as GlTexture | WgpuTexture;
      device.generateMipmaps(texture);
      device.writeSubTexture(texture, 2, 2, 0, 3, new Uint8Array(0));
      expect(texture.mipmapped).toBe(true);
    }
  });
});

describe('after resolving into a mipmapped target', () => {
  it('both backends sample its color\'s level 0 alone until mipmaps are generated again', () => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    for (const device of [gl, gpu] as GpuDevice[]) {
      const source = device.createTarget({ width: 8, height: 8, samples: 4 });
      const dest = device.createTarget({ width: 8, height: 8 });
      const color = dest.color as GlTexture | WgpuTexture;
      device.generateMipmaps(color);
      device.resolve(source, dest, 8, 8, 0, 0);
      expect(color.mipmapped).toBe(false);
    }
  });
});

describe('after a pass clearing a mipmapped target', () => {
  it('both backends sample its color\'s level 0 alone until mipmaps are generated again', () => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    for (const device of [gl, gpu] as GpuDevice[]) {
      const target = device.createTarget({ width: 8, height: 8 });
      const color = target.color as GlTexture | WgpuTexture;
      device.generateMipmaps(color);
      device.beginPass({ target, viewport: { x: 0, y: 0, width: 8, height: 8 }, clear: { color: true } });
      device.endPass();
      expect(color.mipmapped).toBe(false);
      device.generateMipmaps(color);
      expect(color.mipmapped).toBe(true);
    }
  });
});
