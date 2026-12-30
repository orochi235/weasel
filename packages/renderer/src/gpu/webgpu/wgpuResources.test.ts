import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';
import { WebGPUDevice } from './WebGPUDevice';
import { Samplers, type WgpuTexture } from './wgpuResources';
import type { WgpuTarget } from './wgpuTargets';

const SAMPLING = { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' } as const;

/** A device whose image copies throw, as a tainted image's does. */
function tainted() {
  const fake = fakeGpuDevice();
  fake.device.queue.copyExternalImageToTexture = () => { throw new DOMException('tainted', 'SecurityError'); };
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const flush = () => {
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.endPass();
  };
  return { fake, gpu, flush };
}

const image = (side: number) => ({ source: { width: side, height: side } as ImageData, premultiply: true });

it('rasterizes a registered SVG element before handing it to the GPU queue', () => {
  const fake = fakeGpuDevice();
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const source = document.createElement('img');
  source.src = 'data:image/svg+xml,%3Csvg%3E';
  Object.defineProperties(source, { naturalWidth: { value: 16 }, naturalHeight: { value: 8 } });
  const drawImage = vi.fn();
  const copy = vi.spyOn(fake.device.queue, 'copyExternalImageToTexture');
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
  try {
    gpu.createTexture('rgba8', SAMPLING, { source, premultiply: true });
    expect(drawImage).toHaveBeenCalledWith(source, 0, 0, 16, 8);
    expect(copy).toHaveBeenCalledWith(
      { source: expect.any(HTMLCanvasElement) },
      expect.objectContaining({ premultipliedAlpha: true }),
      [16, 8],
    );
  } finally {
    getContext.mockRestore();
    gpu.dispose();
  }
});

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

describe('a WebGPU target emptied while a pass draws into it', () => {
  it('draws the rest of the pass into its new texture', () => {
    const fake = fakeGpuDevice();
    const passes: GPURenderPassDescriptor[] = [];
    const make = fake.device.createCommandEncoder.bind(fake.device);
    fake.device.createCommandEncoder = ((desc?: GPUCommandEncoderDescriptor) => {
      const encoder = make(desc);
      const begin = encoder.beginRenderPass.bind(encoder);
      encoder.beginRenderPass = (pass: GPURenderPassDescriptor) => { passes.push(pass); return begin(pass); };
      return encoder;
    }) as GPUDevice['createCommandEncoder'];
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 4, height: 4 }) as WgpuTarget;
    gpu.beginPass({ target, viewport: { x: 0, y: 0, width: 4, height: 4 } });
    gpu.writeTexture(target.color!, { width: 4, height: 4, data: null });
    const textureOf = (view: GPUTextureView) => (view as unknown as { texture: unknown }).texture;
    const attached = [...passes[passes.length - 1].colorAttachments][0]!.view;
    expect(textureOf(attached)).toBe(textureOf(target.color!.gpu.createView()));
    gpu.endPass();
  });
});

describe('a WebGPU target whose color is mipmapped', () => {
  it('counts every level its color holds in its bytes', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 256, height: 256 });
    gpu.generateMipmaps(target.color!);
    gpu.writeTexture(target.color!, { width: 256, height: 256, data: new Uint8Array(256 * 256 * 4) });
    expect(target.bytes).toBe(349524);
  });
});

it('rejects oversized allocation and replacement before creating a GPU texture', () => {
  const { fake, gpu } = tainted();
  const texture = gpu.createTexture('rgba8', SAMPLING, { width: 8192, height: 1, data: null }) as WgpuTexture;
  const original = { gpu: texture.gpu, width: texture.width, height: texture.height, version: texture.version };
  const count = fake.textures.length;
  expect(() => gpu.createTexture('rgba8', SAMPLING, { width: 1, height: 8193, data: null })).toThrow(RangeError);
  expect(() => gpu.writeTexture(texture, image(8193))).toThrow(RangeError);
  expect(fake.textures).toHaveLength(count);
  expect(texture).toMatchObject(original);
  expect(texture.gpu).toBe(original.gpu);
});

describe('a WebGPU sampler', () => {
  it.each(['nearest', 'linear'] as const)('filters %s within a level while blending between them', (min) => {
    const { device } = fakeGpuDevice();
    const make = vi.spyOn(device, 'createSampler');
    new Samplers(device).get({ min, mag: 'linear', mipmap: true, wrapS: 'clamp', wrapT: 'clamp' });
    expect(make).toHaveBeenCalledWith(expect.objectContaining({ minFilter: min, mipmapFilter: 'linear' }));
  });
});
