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

describe('a clear or a draw under a scissor covering no pixel of a mipmapped target', () => {
  const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
  const FRAG = '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }\n';
  const WGSL = [
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
  ].join('\n');
  const devices = (): GpuDevice[] => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return [gl, new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true)];
  };

  it.each([
    ['zero-width', { x: 2, y: 2, width: 0, height: 4 }],
    ['wholly off the target', { x: 20, y: 0, width: 4, height: 4 }],
  ])('leaves its mipmaps valid on both backends, for a %s scissor', (_, scissor) => {
    for (const device of devices()) {
      const target = device.createTarget({ width: 8, height: 8, ids: true });
      const color = target.color as GlTexture | WgpuTexture;
      const ids = target.ids as GlTexture | WgpuTexture;
      device.generateMipmaps(color);
      device.generateMipmaps(ids);
      device.beginPass({ target, viewport: { x: 0, y: 0, width: 8, height: 8 }, scissor, clear: { color: true } });
      const program = device.createProgram({ glsl: { vert: VERT, frag: FRAG }, wgsl: WGSL });
      const geometry = device.createGeometry({
        vertexBuffers: [{ buffer: device.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
          attributes: [{ location: 0, components: 2, offset: 0 }] }],
        indexBuffer: device.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
      });
      device.setScissor({ x: 0, y: 0, width: 8, height: 0 });
      device.draw({ program, blend: null, colorWrite: true, stencil: null, ids: true }, geometry, 3);
      device.endPass();
      expect(color.mipmapped).toBe(true);
      expect(ids.mipmapped).toBe(true);
    }
  });
});

describe('a WebGPU draw whose shader has no output for the ids', () => {
  it('leaves the ids mipmaps valid, as its pipeline leaves the ids unwritten', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 8, height: 8, ids: true });
    const color = target.color as WgpuTexture;
    const ids = target.ids as WgpuTexture;
    gpu.generateMipmaps(color);
    gpu.generateMipmaps(ids);
    const program = gpu.createProgram({ wgsl: [
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
    ].join('\n') });
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
        attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    gpu.beginPass({ target, viewport: { x: 0, y: 0, width: 8, height: 8 } });
    gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: true }, geometry, 3);
    gpu.endPass();
    expect(color.mipmapped).toBe(false);
    expect(ids.mipmapped).toBe(true);
  });
});

describe('an operation that writes no pixel of a mipmapped target', () => {
  const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
  const FRAG = '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }\n';
  const WGSL = [
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
  ].join('\n');
  const devices = (): [string, GpuDevice][] => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return [['WebGL', gl], ['WebGPU', new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true)]];
  };
  const full = { x: 0, y: 0, width: 8, height: 8 };

  it.each([
    ['no indices', full, null, 0, undefined],
    ['no instances', full, null, 3, 0],
    ['a viewport wholly off the target', { x: 8, y: 0, width: 8, height: 8 }, null, 3, undefined],
    ['a viewport below the target', { x: 0, y: -8, width: 8, height: 8 }, null, 3, undefined],
    ['a viewport of no area', { x: 2, y: 2, width: 0, height: 4 }, null, 3, undefined],
    ['a viewport under a pixel wide', { x: 0, y: 0, width: 0.75, height: 8 }, null, 3, undefined],
    ['a viewport beside its scissor', { x: 0, y: 0, width: 4, height: 8 }, { x: 4, y: 0, width: 4, height: 8 }, 3, undefined],
  ] as const)('a draw of %s is not issued and leaves its mipmaps valid on both backends', (_, viewport, scissor, count, instances) => {
    for (const [name, device] of devices()) {
      const target = device.createTarget({ width: 8, height: 8, ids: true });
      const color = target.color as GlTexture | WgpuTexture;
      const ids = target.ids as GlTexture | WgpuTexture;
      device.generateMipmaps(color);
      device.generateMipmaps(ids);
      const program = device.createProgram({ glsl: { vert: VERT, frag: FRAG }, wgsl: WGSL });
      const geometry = device.createGeometry({
        vertexBuffers: [{ buffer: device.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
          attributes: [{ location: 0, components: 2, offset: 0 }] }],
        indexBuffer: device.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
      });
      device.beginPass({ target, viewport: full });
      device.setViewport(viewport);
      device.setScissor(scissor);
      const issued = device.draw({ program, blend: null, colorWrite: true, stencil: null, ids: true }, geometry, count, 0, instances);
      device.endPass();
      expect([name, issued]).toEqual([name, false]);
      expect([name, color.mipmapped, ids.mipmapped]).toEqual([name, true, true]);
    }
  });

  it.each([
    ['right of', 8, 0],
    ['above', 0, 8],
    ['left of', -8, 0],
    ['below', 0, -8],
  ] as const)('a resolve wholly %s the destination leaves its mipmaps valid on both backends', (_, x, y) => {
    for (const [name, device] of devices()) {
      for (const samples of [4, 0]) {
        const source = device.createTarget({ width: 8, height: 8, samples });
        const dest = device.createTarget({ width: 8, height: 8 });
        const color = dest.color as GlTexture | WgpuTexture;
        device.generateMipmaps(color);
        device.resolve(source, dest, 8, 8, x, y);
        expect([name, samples, color.mipmapped]).toEqual([name, samples, true]);
      }
    }
  });

  it('a resolve still refuses a bad destination before finding it copies nothing', () => {
    for (const [, device] of devices()) {
      const target = device.createTarget({ width: 8, height: 8 });
      expect(() => device.resolve(target, target, 8, 8, 8, 0)).toThrow('distinct source and destination targets');
    }
  });
});
