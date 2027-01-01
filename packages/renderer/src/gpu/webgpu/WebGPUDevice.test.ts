import { describe, expect, it, vi } from 'vitest';
import type { GpuGeometry, GpuProgram } from '../types';
import { WebGPUDevice } from './WebGPUDevice';
import type { WgpuProgram } from './wgpuProgram';
import type { WgpuTarget } from './wgpuTargets';
import { WgpuGroupBindings } from './wgpuBindings';
import type { WgpuTexture } from './wgpuResources';
import { KIT_WGSL } from './wgsl/kitPrograms';
import { NDC_WGSL } from './wgsl/common';
import { WeaselRenderer } from '../../WeaselRenderer';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';

/** A renderer on `fake`'s device, drawing to a canvas of its own. */
function renderer(fake = fakeGpuDevice()) {
  const canvas = { width: 64, height: 64 };
  const r = new WeaselRenderer({
    gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
    width: 64, height: 64, dpr: 1,
  });
  return { fake, r };
}

describe('a WebGPU renderer given the context of another canvas', () => {
  it('refuses it, rather than sizing one canvas and presenting into the other', () => {
    const fake = fakeGpuDevice();
    const canvas = { width: 64, height: 64 } as unknown as HTMLCanvasElement;
    expect(() => new WeaselRenderer({
      gpu: { device: fake.device, canvas, context: fake.context }, width: 64, height: 64, dpr: 1,
    })).toThrow(/another canvas/);
    expect((fake.context as unknown as { configured: boolean }).configured).toBe(false);
  });
});

describe('a second WebGPU renderer on a canvas', () => {
  it('is refused while the first draws there, naming WebGL as the way to share one, and taken once it is disposed', () => {
    const fake = fakeGpuDevice();
    const open = () => new WeaselRenderer({
      gpu: { device: fake.device, canvas: fake.canvas as unknown as HTMLCanvasElement, context: fake.context },
      width: 64, height: 64, dpr: 1,
    });
    const first = open();
    expect(open).toThrow(/WebGL/);
    first.dispose();
    open().dispose();
  });
});

describe('a WebGPU renderer whose constructor throws once its device is open', () => {
  it('gives its canvas up, configuration and all, for the next renderer to take', () => {
    const fake = fakeGpuDevice();
    let refuses = true;
    const canvas = {
      height: 64,
      get width() { return 64; },
      set width(_: number) { if (refuses) throw new Error('refused to size'); },
    } as unknown as HTMLCanvasElement;
    const context = fake.contextOf(canvas);
    const open = () => new WeaselRenderer({ gpu: { device: fake.device, canvas, context }, width: 64, height: 64, dpr: 1 });
    expect(open).toThrow('refused to size');
    expect((context as unknown as { configured: boolean }).configured).toBe(false);
    refuses = false;
    open().dispose();
  });
});

describe('a WebGPU renderer', () => {
  it('destroys every buffer and texture it made when disposed', () => {
    const { fake, r } = renderer();
    r.render([{ kind: 'rect', x: 0, y: 0, width: 10, height: 10, fill: { kind: 'solid', color: [1, 0, 0, 1] } } as never]);
    r.dispose();
    const kept = [...fake.buffers, ...fake.textures].filter((o) => !o.destroyed && o.label !== 'context');
    expect(kept.map((o) => o.label)).toEqual([]);
  });

  it('gives up the configuration it put on the canvas\'s context when disposed, the caller\'s context too', () => {
    const fake = fakeGpuDevice();
    const r = new WeaselRenderer({
      gpu: { device: fake.device, canvas: fake.canvas as unknown as HTMLCanvasElement, context: fake.context },
      width: 64, height: 64, dpr: 1,
    });
    const context = fake.context as unknown as { configured: boolean };
    expect(context.configured).toBe(true);
    r.dispose();
    expect(context.configured).toBe(false);
  });
});

it.each(['linear', 'nearest'] as const)('keys %s texture bindings by their effective anisotropy', (filter) => {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const sampler = vi.spyOn(fake.device, 'createSampler');
  const bind = vi.spyOn(fake.device, 'createBindGroup');
  const textures = [gpu.createTexture(
    'rgba8', { min: filter, mag: filter, mipmap: true, wrapS: 'clamp', wrapT: 'clamp', anisotropy: 1 },
    { width: 2, height: 2, data: null },
  ) as WgpuTexture];
  const groups = new WgpuGroupBindings(gpu, [[{ binding: 0, kind: 'sampler', texture: 'tex' }]]);
  const first = groups.bind(0, textures);
  gpu.setSampling(textures[0], { anisotropy: 8 });
  const second = groups.bind(0, textures);
  if (filter === 'linear') {
    expect(second).not.toBe(first);
    expect(sampler).toHaveBeenLastCalledWith(expect.objectContaining({ maxAnisotropy: 8 }));
    expect(bind).toHaveBeenLastCalledWith(expect.objectContaining({
      entries: [{ binding: 0, resource: sampler.mock.results.at(-1)?.value }],
    }));
  } else {
    expect(second).toBe(first);
    expect(sampler).toHaveBeenCalledTimes(1);
  }
});

describe('a WebGPU device drawing with a program the GPU refuses', () => {
  function drawOnce(gpu: WebGPUDevice, program: GpuProgram, geometry: GpuGeometry): boolean {
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    const issued = gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    gpu.endPass();
    return issued;
  }

  it.each(['refused', 'accepted', 'overwritten'])('keeps or drops mipmaps when a provisional draw is %s', async (outcome) => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 16, height: 16 }) as WgpuTarget;
    const color = target.color!;
    gpu.generateMipmaps(color);
    expect(color.mipmapped).toBe(true);
    const program = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const geometry = gpu.createGeometry({
      vertexBuffers: [{
        buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'),
        stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }],
      }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    fake.failPipelines = outcome !== 'accepted';
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      gpu.beginPass({ target, viewport: { x: 0, y: 0, width: 16, height: 16 } });
      expect(gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3)).toBe(true);
      gpu.endPass();
      expect(color.mipmapped).toBe(false);
      if (outcome === 'overwritten') gpu.writeSubTexture(color, 0, 0, 1, 1, new Uint8Array(4));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(color.mipmapped).toBe(outcome === 'refused');
    } finally {
      error.mockRestore();
      gpu.dispose();
    }
  });

  it('finishes synchronous shader reflection before creating a module', () => {
    const fake = fakeGpuDevice();
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const createModule = vi.spyOn(fake.device, 'createShaderModule');
    expect(() => gpu.createProgram({ wgsl: '@vertex fn vs() -> @builtin(position) vec4f { return vec4f(); }' })).toThrow();
    expect(createModule).not.toHaveBeenCalled();
    gpu.dispose();
  });

  it('stops drawing with it once the refusal arrives, which would void every command beside it', async () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const vertices = gpu.createBuffer('vertex', new Float32Array(6), 'static');
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: vertices, stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    fake.failPipelines = true;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(drawOnce(gpu, program, geometry)).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    fake.passCalls.length = 0;
    // Declined, so the frame's draw-call count leaves it out.
    expect(drawOnce(gpu, program, geometry)).toBe(false);
    expect(fake.passCalls.filter(([m]) => m === 'drawIndexed' || m === 'setPipeline')).toEqual([]);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it.each(['out-of-memory', 'internal'] as const)('handles a pipeline %s error outside the validation scope', async (filter) => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const vertices = gpu.createBuffer('vertex', new Float32Array(6), 'static');
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: vertices, stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    fake.failPipelines = filter;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    drawOnce(gpu, program, geometry);
    const first = fake.passCalls.find(([method]) => method === 'setPipeline')?.[1];
    await new Promise((r) => setTimeout(r, 0));
    fake.passCalls.length = 0;
    fake.failPipelines = false;
    expect(drawOnce(gpu, program, geometry)).toBe(filter === 'out-of-memory');
    const replacement = fake.passCalls.find(([method]) => method === 'setPipeline')?.[1];
    if (filter === 'out-of-memory') {
      expect(replacement).toBeDefined();
      expect(replacement).not.toBe(first);
    } else {
      expect(replacement).toBeUndefined();
    }
    error.mockRestore();
  });

  it('leaves the draws it declined out of the frame stats', async () => {
    const { fake, r } = renderer();
    const red = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind: 'solid', color: '#f00' } } } as const;
    fake.failPipelines = true;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    r.render([red]);
    await new Promise((res) => setTimeout(res, 0));
    fake.passCalls.length = 0;
    r.render([red]);
    error.mockRestore();
    const issued = fake.passCalls.filter(([m]) => m === 'drawIndexed').length;
    expect(issued).toBe(0);
    expect(r.lastFrameStats().drawCalls).toBe(issued);
    r.dispose();
  });

  it('still draws with its other pipelines once one of them is refused', async () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const vertices = gpu.createBuffer('vertex', new Float32Array(6), 'static');
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: vertices, stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    drawOnce(gpu, program, geometry);
    await new Promise((r) => setTimeout(r, 0));
    fake.failPipelines = true;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const blended = { program, blend: { source: 'one', destination: 'one-minus-source-alpha' }, colorWrite: true, stencil: null, ids: false } as const;
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.draw(blended, geometry, 3);
    gpu.endPass();
    await new Promise((r) => setTimeout(r, 0));
    fake.passCalls.length = 0;
    drawOnce(gpu, program, geometry);
    error.mockRestore();
    expect(fake.passCalls.filter(([m]) => m === 'drawIndexed')).toHaveLength(1);
  });

  it('draws with it in a submit of its own until the GPU answers, so the draws beside it survive a refusal', async () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const good = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const bad = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const vertices = gpu.createBuffer('vertex', new Float32Array(6), 'static');
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: vertices, stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    drawOnce(gpu, good, geometry);
    await new Promise((r) => setTimeout(r, 0));
    fake.failPipelines = true;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const submit = fake.device.queue.submit.bind(fake.device.queue);
    const drawsPerSubmit: number[] = [];
    let seen = fake.passCalls.length;
    fake.device.queue.submit = (buffers) => {
      drawsPerSubmit.push(fake.passCalls.slice(seen).filter(([m]) => m === 'drawIndexed').length);
      seen = fake.passCalls.length;
      submit(buffers);
    };
    const state = (program: GpuProgram) => ({ program, blend: null, colorWrite: true, stencil: null, ids: false });
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.draw(state(good), geometry, 3);
    gpu.draw(state(bad), geometry, 3);
    gpu.draw(state(good), geometry, 3);
    gpu.endPass();
    await new Promise((r) => setTimeout(r, 0));
    error.mockRestore();
    expect(drawsPerSubmit.filter((n) => n > 0)).toEqual([1, 1, 1]);
  });
});

describe('a WebGPU device reading back across a device loss', () => {
  it('answers no ids, as a lost WebGL context does, rather than rejecting, and frees the readback buffer', async () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 8, height: 8, ids: true });
    fake.lose('destroyed');
    const before = fake.buffers.length;
    await expect(gpu.readIds(target, { x: 0, y: 0, width: 2, height: 2 })).resolves.toEqual(new Uint8Array(16));
    await expect(gpu.readCanvas({ x: 0, y: 0, width: 2, height: 2 })).resolves.toEqual(new Uint8Array(16));
    expect(fake.buffers.slice(before).filter((b) => !b.destroyed)).toEqual([]);
  });
});

describe('a WGSL program written by array slot', () => {
  it('takes a write to one slot by its GLSL name, as a GL program does', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: [
      'struct U { u_ripples: array<vec4f, 3> }',
      '@group(1) @binding(0) var<uniform> u: U;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return u.u_ripples[2]; }',
    ].join('\n') }) as WgpuProgram;
    program.lookupUniforms(['u_ripples']);
    expect(program.has('u_ripples[2]')).toBe(true);
    program.set('u_ripples[2]', 'vec4', [1, 2, 3, 4]);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    expect(Array.from(new Float32Array(mirror.buffer, 32, 4))).toEqual([1, 2, 3, 4]);
  });

  it('writes from that slot to the array\'s end, as GL writes from an element\'s location', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: [
      'struct U { u_ripples: array<vec4f, 4>, after: vec4f }',
      '@group(1) @binding(0) var<uniform> u: U;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return u.u_ripples[2] + u.after; }',
    ].join('\n') }) as WgpuProgram;
    program.lookupUniforms(['u_ripples']);
    program.set('u_ripples[2]', 'vec4', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    expect(Array.from(new Float32Array(mirror.buffer, 32, 12))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0]);
  });
});

describe('a WGSL program whose own struct shares a member name with the kit block', () => {
  it('writes the kit name to the kit block and the bare name to its own', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: [
      'struct Kit { bounds: vec4f }',
      '@group(0) @binding(0) var<uniform> kit: Kit;',
      'struct Params { bounds: vec4f }',
      '@group(1) @binding(0) var<uniform> params: Params;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return kit.bounds + params.bounds; }',
    ].join('\n') }) as WgpuProgram;
    program.lookupUniforms(['u_bounds', 'bounds']);
    program.set4f('u_bounds', 1, 2, 3, 4);
    program.set4f('bounds', 5, 6, 7, 8);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    expect(Array.from(new Float32Array(mirror.buffer, 0, 4))).toEqual([1, 2, 3, 4]);
    expect(Array.from(new Float32Array(mirror.buffer, 256, 4))).toEqual([5, 6, 7, 8]);
  });
});

describe('a WGSL program looked up through some of its uniforms', () => {
  it('ignores the names left out, as the GpuProgram contract and a GL program do', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: [
      'struct Params { tint: vec4f, opacity: f32, ramp: array<vec4f, 2> }',
      '@group(1) @binding(0) var<uniform> params: Params;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return params.tint * params.opacity + params.ramp[1]; }',
    ].join('\n') }) as WgpuProgram;
    program.lookupUniforms(['tint']);
    program.set4f('tint', 1, 2, 3, 4);
    program.set1f('opacity', 5);
    expect([program.has('tint'), program.has('opacity'), program.array('ramp')]).toEqual([true, false, undefined]);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    expect(Array.from(new Float32Array(mirror.buffer, 0, 5))).toEqual([1, 2, 3, 4, 0]);
  });
});

describe('a WGSL program with a member of its own named u_targetHeight', () => {
  it('keeps the value it was given across a draw, which writes the target height only for the kit hull stage', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: [
      'struct Params { u_targetHeight: i32 }',
      '@group(1) @binding(0) var<uniform> params: Params;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return vec4f(f32(params.u_targetHeight)); }',
    ].join('\n') }) as WgpuProgram;
    program.lookupUniforms(['u_targetHeight']);
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    program.set1i('u_targetHeight', 7);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    gpu.endPass();
    const mirror = new Uint8Array(program.uploadBytes(99, 256));
    program.upload(mirror, 0, 99, 256);
    expect(new Int32Array(mirror.buffer, 0, 1)[0]).toBe(7);
  });
});

describe('a WebGPU buffer written off a 4-byte boundary', () => {
  function device() {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  }

  it('refuses a write that would zero the bytes after it, or that starts between words', () => {
    const gpu = device();
    const indices = gpu.createBuffer('index', new Uint16Array(8), 'dynamic');
    expect(() => gpu.writeBuffer(indices, 0, new Uint16Array([1, 2, 3]))).toThrow(/multiple of 4/);
    expect(() => gpu.writeBuffer(indices, 2, new Uint16Array([1, 2]))).toThrow(/multiple of 4/);
  });

  it('takes one ending on the buffer\'s end, whose padding falls past it', () => {
    const gpu = device();
    const indices = gpu.createBuffer('index', new Uint16Array(3), 'dynamic');
    expect(() => gpu.writeBuffer(indices, 0, new Uint16Array([1, 2, 3]))).not.toThrow();
  });
});

describe('a WebGPU target asked for a sample count the device does not make', () => {
  it('reports the samples it made and the bytes they take', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const eight = gpu.createTarget({ width: 4, height: 4, samples: 8, stencil: true });
    expect([eight.samples, eight.bytes]).toEqual([4, 16 * 4 * 8]);
    const one = gpu.createTarget({ width: 4, height: 4, samples: 1 });
    expect([one.samples, one.bytes, one.color !== null]).toEqual([0, 16 * 4, true]);
  });

  it('refuses a multisampled target with ids, whose attachments could not share a pass', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    expect(() => gpu.createTarget({ width: 4, height: 4, samples: 4, ids: true })).toThrow('multisampled target cannot have ids');
  });
});

describe('a WebGPU target whose color texture is replaced', () => {
  it('draws into level 0 of the texture its color now holds, after mipmapping', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 4, height: 4, ids: true }) as WgpuTarget;
    gpu.writeTexture(target.color!, { width: 4, height: 4, data: null });
    gpu.generateMipmaps(target.color!);
    gpu.generateMipmaps(target.ids!);
    type View = { texture: unknown; desc?: GPUTextureViewDescriptor };
    for (const [view, texture] of [[target.colorView(), target.color!], [target.idsView()!, target.ids!]] as const) {
      expect((view as unknown as View).texture).toBe((texture.gpu.createView() as unknown as View).texture);
      expect((view as unknown as View).desc).toEqual({ baseMipLevel: 0, mipLevelCount: 1 });
    }
  });
});

describe('a mipmapped WebGPU target written by a pass', () => {
  function setup() {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 4, height: 4, ids: true }) as WgpuTarget;
    const program = gpu.createProgram({ wgsl: KIT_WGSL.pathFill.code });
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    const mipmapped = () => [target.color!.mipmapped, target.ids!.mipmapped];
    return { gpu, target, program, geometry, mipmapped };
  }
  const viewport = { x: 0, y: 0, width: 4, height: 4 };

  it('samples level 0 alone of its color and its ids once a clear writes them', () => {
    const { gpu, target, mipmapped } = setup();
    gpu.generateMipmaps(target.color!);
    gpu.generateMipmaps(target.ids!);
    gpu.beginPass({ target, viewport, clear: { color: true } });
    expect(mipmapped()).toEqual([false, false]);
    gpu.endPass();
  });

  it('keeps the mipmaps a pass made until a draw after them writes level 0', () => {
    const { gpu, target, program, geometry, mipmapped } = setup();
    gpu.beginPass({ target, viewport });
    gpu.generateMipmaps(target.color!);
    gpu.generateMipmaps(target.ids!);
    expect(mipmapped()).toEqual([true, true]);
    gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    expect(mipmapped()).toEqual([false, true]);
    gpu.draw({ program, blend: null, colorWrite: false, stencil: null, ids: true }, geometry, 3);
    expect(mipmapped()).toEqual([false, false]);
    gpu.endPass();
  });
});

describe('WebGPU renderers built and freed on one shared device', () => {
  /** `fake`, with each reaction registered on its `device.lost` counted. A reaction on a promise that
   *  never settles holds what it closes over for as long as the device lives. */
  function countingLoss() {
    const fake = fakeGpuDevice();
    const real = fake.device.lost;
    const counted = { reactions: 0 };
    Object.defineProperty(fake.device, 'lost', {
      value: new Proxy(real, {
        get: (promise, key) => (key !== 'then' ? Reflect.get(promise, key)
          : (ok?: () => unknown, no?: () => unknown) => { counted.reactions++; return promise.then(ok, no); }),
      }),
    });
    return { fake, counted };
  }

  it('leave nothing of a freed renderer waiting on the device', () => {
    const { fake, counted } = countingLoss();
    renderer(fake).r.dispose();
    const afterOne = counted.reactions;
    for (let i = 0; i < 5; i++) renderer(fake).r.dispose();
    expect(counted.reactions).toBe(afterOne);
  });

  it('still hear the device go, and log it once', async () => {
    const { fake } = countingLoss();
    const a = renderer(fake).r;
    const b = renderer(fake).r;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.lose();
    await new Promise((r) => setTimeout(r, 0));
    expect([a.isContextLost(), b.isContextLost()]).toEqual([true, true]);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe('a WebGPU renderer whose device is lost', () => {
  const tile = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { kind: 'solid', color: '#f00' } } } as const;

  it('forgets its baked tiles at the loss, with no restore to wait for', async () => {
    const { fake, r } = renderer();
    expect(r.tiles.bake([tile], 8)).not.toBeNull();
    expect(r.tiles.count).toBe(1);
    const generation = r.tiles.generation;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.lose();
    await new Promise((res) => setTimeout(res, 0));
    error.mockRestore();
    expect([r.tiles.count, r.tiles.bytes]).toEqual([0, 0]);
    expect(r.tiles.generation).not.toBe(generation);
    r.dispose();
  });

  it('is not called once disposed', async () => {
    const { fake, r } = renderer();
    r.dispose();
    const generation = r.tiles.generation;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.lose();
    await new Promise((res) => setTimeout(res, 0));
    error.mockRestore();
    expect(r.tiles.generation).toBe(generation);
  });
});

describe('a WebGPU canvas with no area', () => {
  it('keeps the buffers it made for it from pass to pass rather than making new ones each time', () => {
    const fake = fakeGpuDevice(0, 0);
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const before = fake.textures.length;
    for (let i = 0; i < 3; i++) {
      gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 0, height: 0 } });
      gpu.endPass();
    }
    const made = fake.textures.slice(before).filter((t) => t.label.startsWith('canvas'));
    expect(made.map((t) => t.label).sort()).toEqual(['canvas color', 'canvas resolved', 'canvas stencil']);
  });
  it('takes no context texture, which a canvas with no area cannot have, so the submit stays valid', () => {
    const fake = fakeGpuDevice(0, 10);
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 0, height: 10 } });
    gpu.endPass();
    expect(fake.textures.filter((t) => t.label === 'context')).toEqual([]);
  });
});

describe('a WebGPU canvas read back before and after a resize', () => {
  function copies(fake: ReturnType<typeof fakeGpuDevice>) {
    const calls: unknown[][] = [];
    const make = fake.device.createCommandEncoder.bind(fake.device);
    fake.device.createCommandEncoder = ((desc?: GPUCommandEncoderDescriptor) => {
      const encoder = make(desc);
      encoder.copyTextureToBuffer = (...args: unknown[]) => { calls.push(args); };
      return encoder;
    }) as GPUDevice['createCommandEncoder'];
    return calls;
  }

  it('reads the bottom rows of the frame drawn while the size is unchanged', () => {
    const fake = fakeGpuDevice(64, 64);
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.endPass();
    const calls = copies(fake);
    void gpu.readCanvas({ x: 0, y: 0, width: 2, height: 2 });
    expect((calls[0][0] as GPUTexelCopyTextureInfo).origin).toEqual([0, 62]);
  });

  it.each([[64, 32], [128, 128]])('reads transparent pixels once resized to %ix%i, as a resized WebGL canvas holds', async (width, height) => {
    const fake = fakeGpuDevice(64, 64);
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.endPass();
    const calls = copies(fake);
    fake.canvas.width = width;
    fake.canvas.height = height;
    await expect(gpu.readCanvas({ x: 0, y: 0, width: 2, height: 2 })).resolves.toEqual(new Uint8Array(16));
    expect(calls).toEqual([]);
    fake.canvas.width = fake.canvas.height = 64;
    await gpu.readCanvas({ x: 0, y: 0, width: 2, height: 2 });
    expect(calls).toEqual([]);
  });

  it('discards the frame when notified of a same-size resize during a pass', async () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.canvasResized();
    const cleared = fake.passes.at(-1)!.desc;
    expect([...cleared.colorAttachments][0]!.loadOp).toBe('clear');
    expect(cleared.depthStencilAttachment!.stencilLoadOp).toBe('clear');
    await gpu.readCanvas({ x: 0, y: 0, width: 2, height: 2 });
    expect(fake.textures.filter((t) => t.label === 'canvas color').map((t) => t.destroyed)).toEqual([true, false]);
    gpu.endPass();
  });

  it('presents what is drawn after a same-size resize during a pass', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const presented: unknown[] = [];
    const make = fake.device.createCommandEncoder.bind(fake.device);
    fake.device.createCommandEncoder = ((desc?: GPUCommandEncoderDescriptor) => {
      const encoder = make(desc);
      encoder.copyTextureToTexture = ((from: GPUTexelCopyTextureInfo) => { presented.push(from.texture); }) as typeof encoder.copyTextureToTexture;
      return encoder;
    }) as GPUDevice['createCommandEncoder'];
    const made = vi.spyOn(fake.device, 'createTexture');
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', false);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.canvasResized();
    gpu.endPass();
    const canvases = made.mock.results.filter((_, i) => made.mock.calls[i][0].label === 'canvas color').map((r) => r.value as unknown);
    expect(canvases).toHaveLength(2);
    expect(presented).toEqual([canvases[1]]);
  });

  it('leaves a pass over another target open through a resize', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: gpu.createTarget({ width: 4, height: 4 }), viewport: { x: 0, y: 0, width: 4, height: 4 } });
    const begun = fake.passes.length;
    gpu.canvasResized();
    expect(fake.passes).toHaveLength(begun);
    gpu.endPass();
  });
});

describe('a WebGPU target with no area', () => {
  it('makes every attachment at least 1×1, as its color is, so a pass over it stays valid', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const before = fake.textures.length;
    const msaa = gpu.createTarget({ width: 0, height: 10, samples: 4, stencil: true });
    const single = gpu.createTarget({ width: 10, height: 0, stencil: true, ids: true });
    expect(msaa.bytes).toBe(320);
    expect(single.bytes).toBe(120);
    const dest = gpu.createTarget({ width: 4, height: 4 });
    gpu.resolve(msaa, dest, 0, 0, 0, 0);
    expect(fake.textures).toHaveLength(before + 6);
    expect(() => gpu.resolve(msaa, msaa, 4, 4, 0, 0)).toThrow(/single-sampled/);
    expect(() => gpu.resolve(dest, dest, 1, 1, 0, 0)).toThrow(/distinct source and destination/);
    const sizes = fake.textures.slice(before).map((t) => (t.desc as unknown as GPUTextureDescriptor).size as number[]);
    expect(sizes.filter((s) => s[0] < 1 || s[1] < 1)).toEqual([]);
  });
});

describe('a WGSL program holding a texture since freed', () => {
  const wgsl = [
    '@group(1) @binding(0) var u_tex: texture_2d<f32>;',
    '@group(1) @binding(1) var u_tex_sampler: sampler;',
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return textureSample(u_tex, u_tex_sampler, vec2f(0.0)); }',
  ].join('\n');

  it('samples nothing in its place, as with none set, rather than a destroyed texture that voids the submit', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl }) as WgpuProgram;
    const texture = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, { width: 2, height: 2, data: null });
    const target = gpu.createTarget({ width: 2, height: 2 }) as WgpuTarget;
    program.setTexture('u_tex', texture);
    expect(program.boundTextures(1, new Set())).not.toContain(texture);
    program.lookupUniforms(['u_tex']);
    program.setTexture('u_tex', texture);
    expect(program.boundTextures(1, new Set())).toContain(texture);
    gpu.deleteTexture(texture);
    expect(program.boundTextures(1, new Set())).not.toContain(texture);
    program.setTexture('u_tex', target.color);
    gpu.deleteTarget(target);
    expect(program.boundTextures(1, new Set())).not.toContain(target.color);
  });
});

describe('a WGSL program given a texture index outside its sampler', () => {
  it('refuses it, as the WebGL backend does', () => {
    const wgsl = [
      '@group(1) @binding(0) var u_a_0: texture_2d<f32>;',
      '@group(1) @binding(1) var u_a_0_sampler: sampler;',
      '@group(1) @binding(2) var u_a_1: texture_2d<f32>;',
      '@group(1) @binding(3) var u_a_1_sampler: sampler;',
      '@group(1) @binding(4) var u_b: texture_2d<f32>;',
      '@group(1) @binding(5) var u_b_sampler: sampler;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return textureSample(u_a_1, u_a_1_sampler, vec2f(0.0)) + textureSample(u_b, u_b_sampler, vec2f(0.0)); }',
    ].join('\n');
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl });
    const tex = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, { width: 1, height: 1, data: null });
    program.lookupUniforms(['u_a', 'u_b']);
    program.setTexture('u_a', tex, 1);
    program.setTexture('u_b', tex);
    expect(() => program.setTexture('u_a', tex, 2)).toThrow(RangeError);
    expect(() => program.setTexture('u_b', tex, 1)).toThrow(RangeError);
    program.setTexture('u_missing', tex, 3);
  });
});

describe('a WGSL program given a texture by a bracketed sampler element', () => {
  it('binds that element, refuses one past the sampler, and ignores a numeric array, as the WebGL backend does', () => {
    const wgsl = [
      'struct U { u_ripples: array<vec4f, 2> }',
      '@group(1) @binding(0) var<uniform> u: U;',
      '@group(1) @binding(1) var u_layers_0: texture_2d<f32>;',
      '@group(1) @binding(2) var u_layers_0_sampler: sampler;',
      '@group(1) @binding(3) var u_layers_1: texture_2d<f32>;',
      '@group(1) @binding(4) var u_layers_1_sampler: sampler;',
      '@group(1) @binding(5) var u_tex: texture_2d<f32>;',
      '@group(1) @binding(6) var u_tex_sampler: sampler;',
      '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
      '@fragment fn fs() -> @location(0) vec4f { return textureSample(u_layers_1, u_layers_1_sampler, vec2f(0.0))'
        + ' + textureSample(u_layers_0, u_layers_0_sampler, vec2f(0.0)) + textureSample(u_tex, u_tex_sampler, vec2f(0.0)) + u.u_ripples[1]; }',
    ].join('\n');
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl }) as unknown as {
      setTexture: (name: string, t: unknown, i?: number) => void;
      has: (name: string) => boolean;
      lookupUniforms: (names: string[]) => void;
      boundTextures: (g: number, attached: ReadonlySet<unknown>) => unknown[];
    };
    const tex = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, { width: 1, height: 1, data: null });
    program.lookupUniforms(['u_layers', 'u_tex', 'u_ripples']);
    program.setTexture('u_layers[1]', tex);
    program.setTexture('u_tex[0]', tex);
    // The group's texture and sampler bindings in binding order, each sampler answering with its texture:
    // u_layers_0 and its sampler, u_layers_1 and its sampler, u_tex and its sampler.
    const bound = program.boundTextures(1, new Set());
    expect(bound).toHaveLength(6);
    expect(bound[0]).not.toBe(tex);
    expect(bound[2]).toBe(tex);
    expect(bound[4]).toBe(tex);
    expect(program.has('u_layers[1]')).toBe(true);
    expect(program.has('u_layers[9]')).toBe(false);
    expect(() => program.setTexture('u_layers[9]', tex)).toThrow(RangeError);
    expect(() => program.setTexture('u_layers[1]', tex, 1)).toThrow(RangeError);
    program.setTexture('u_ripples', tex);
    program.setTexture('u_ripples', tex, 5);
  });
});

describe('a full WGSL module declaring group 2', () => {
  const module = (decl: string, use: string): string => [
    decl,
    `@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return ${use}; }`,
    '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
  ].join('\n');
  const device = (): WebGPUDevice => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    return new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  };

  it("is refused for a uniform of its own there, which would read the kit's viewport fold", () => {
    expect(() => device().createProgram({
      wgsl: module('@group(2) @binding(0) var<uniform> u_tint: vec4f;', 'vec4f(a_position, 0.0, 1.0) * u_tint'),
    })).toThrow(/reserved for the kit's viewport fold/);
  });

  it('is refused for a second binding beside the fold', () => {
    expect(() => device().createProgram({
      wgsl: module(`${NDC_WGSL}\n@group(2) @binding(1) var<uniform> u_more: vec4f;`, 'weasel_clip(vec4f(a_position, 0.0, 1.0)) * u_more'),
    })).toThrow(/reserved for the kit's viewport fold/);
  });

  it("is accepted for the kit's own declaration", () => {
    expect(() => device().createProgram({
      wgsl: module(NDC_WGSL, 'weasel_clip(vec4f(a_position, 0.0, 1.0))'),
    })).not.toThrow();
  });
});

describe('a WebGPU resource deleted', () => {
  const sampling = { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' } as const;

  it('is destroyed at once when no unsubmitted command uses it, even with no frame after', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const before = { textures: fake.textures.length, buffers: fake.buffers.length };
    gpu.deleteTexture(gpu.createTexture('rgba8', sampling, { width: 2, height: 2, data: null }));
    gpu.deleteBuffer(gpu.createBuffer('vertex', 16, 'static'));
    gpu.deleteTarget(gpu.createTarget({ width: 2, height: 2, ids: true, stencil: true }));
    const kept = [...fake.textures.slice(before.textures), ...fake.buffers.slice(before.buffers)].filter((o) => !o.destroyed);
    expect(kept).toEqual([]);
  });

  it('waits for the submit when the open encoder uses it', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const target = gpu.createTarget({ width: 2, height: 2 }) as WgpuTarget;
    gpu.beginPass({ target, viewport: { x: 0, y: 0, width: 2, height: 2 } });
    const color = fake.textures.find((t) => t.label === 'rgba8 2x2')!;
    gpu.deleteTarget(target);
    expect(color.destroyed).toBe(false);
    gpu.endPass();
    expect(color.destroyed).toBe(true);
  });

  it('keeps the texture mipmap generation copied from until the copy is submitted, and submits it with no frame after', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const before = fake.textures.length;
    const texture = gpu.createTexture('rgba8', sampling, { width: 4, height: 4, data: null });
    const first = fake.textures[before]!;
    const atSubmit: boolean[] = [];
    const submit = fake.device.queue.submit.bind(fake.device.queue);
    fake.device.queue.submit = (buffers) => { atSubmit.push(first.destroyed); submit(buffers); };
    gpu.generateMipmaps(texture);
    expect(fake.textures.length).toBeGreaterThan(before + 1);
    expect(atSubmit).toEqual([false]);
    expect(first.destroyed).toBe(true);
  });

  it('frees a multisampled stencil scratch resolved outside a pass and deleted, with no draw after', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const into = gpu.createTarget({ width: 4, height: 4 });
    const before = fake.textures.length;
    const scratch = gpu.createTarget({ width: 4, height: 4, samples: 4, stencil: true });
    gpu.beginPass({ target: scratch, viewport: { x: 0, y: 0, width: 4, height: 4 } });
    gpu.endPass();
    gpu.resolve(scratch, into, 4, 4, 0, 0);
    gpu.deleteTarget(scratch);
    expect(fake.textures.slice(before).filter((t) => !t.destroyed)).toEqual([]);
  });

  it("frees an idle canvas's backing textures on a resize after a submitted pass", () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.endPass();
    gpu.canvasResized();
    expect(fake.textures.filter((t) => t.label === 'canvas color').map((t) => t.destroyed)).toEqual([true]);
  });

  it.each([0, 4])('keeps a deleted %s-sample target attached across readback', async (samples) => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const viewport = { x: 0, y: 0, width: 2, height: 2 };
    gpu.beginPass({ target: null, viewport });
    gpu.endPass();
    const before = fake.textures.length;
    const target = gpu.createTarget({ width: 2, height: 2, samples, stencil: true, ids: samples === 0 });
    const attachments = fake.textures.slice(before);
    gpu.beginPass({ target, viewport });
    gpu.deleteTarget(target);
    await gpu.readCanvas(viewport);
    expect(attachments.every((texture) => !texture.destroyed)).toBe(true);
    if (samples === 0) {
      await gpu.readIds(target, viewport);
      expect(attachments.every((texture) => !texture.destroyed)).toBe(true);
    }
    gpu.endPass();
    expect(attachments.every((texture) => texture.destroyed)).toBe(true);
  });

  it('still waits for the pass to end before freeing what a deletion during it retires', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const before = fake.textures.length;
    const texture = gpu.createTexture('rgba8', sampling, { width: 2, height: 2, data: null });
    const made = fake.textures[before]!;
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.canvasResized();
    gpu.deleteTexture(texture);
    expect(fake.textures.filter((t) => t.label === 'canvas color').map((t) => t.destroyed)).toEqual([false, false]);
    gpu.endPass();
    expect(fake.textures.filter((t) => t.label === 'canvas color').map((t) => t.destroyed)).toEqual([true, false]);
    expect(made.destroyed).toBe(true);
  });
});

describe('programsReady on WebGPU', () => {
  it('waits for the pipelines a frame started, not only for the shader modules', async () => {
    const { fake, r } = renderer();
    const tick = () => new Promise((done) => setTimeout(done, 0));
    await tick();
    expect(r.programsReady()).toBe(true);
    const answers: (() => void)[] = [];
    vi.spyOn(fake.device, 'popErrorScope').mockImplementation(() => new Promise((done) => { answers.push(() => done(null)); }));
    r.render([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 8, height: 8 }, fill: { paint: { color: '#f00' } } }]);
    await tick();
    expect(answers.length).toBeGreaterThan(0);
    expect(r.programsReady()).toBe(false);
    for (const answer of answers) answer();
    await tick();
    expect(r.programsReady()).toBe(true);
  });
});

describe('a WebGPU buffer write', () => {
  it('refuses one running past the buffer, which would drop the write with a device error', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const buffer = gpu.createBuffer('vertex', 6, 'dynamic');
    gpu.writeBuffer(buffer, 0, new Uint8Array(6));
    expect(() => gpu.writeBuffer(buffer, 0, new Uint8Array(10))).toThrow(/buffer write/);
    expect(() => gpu.writeBuffer(buffer, 4, new Uint8Array(4))).toThrow(/buffer write/);
  });
});

describe('reflection of custom WGSL uniforms', () => {
  it('reads spaced attributes, flat nested array sizes, and independent numbered textures', () => {
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    const program = gpu.createProgram({ wgsl: `
      struct Nested { items: array<vec4f, 2> }
      struct Uniforms { weights: array<array<vec4f, 2>, 2>, wrapped: array<Nested, 2> }
      @ group(1) @ binding(0) var<uniform> uniforms: Uniforms;
      @ group(1) @ binding(1) var detail: texture_2d<f32>;
      @ group(1) @ binding(2) var detail_1: texture_2d<f32>;
      @ group(1) @ binding(3) var single_0: texture_2d<f32>;
      @/* stage */vertex fn vs(@ location(0) p: vec2f) -> @ builtin(position) vec4f {
        return vec4f(p, 0, 1);
      }
      @ fragment fn fs() -> @ location(0) vec4f { return uniforms.weights[0][0]; }
    ` });
    program.lookupUniforms(['weights', 'wrapped', 'detail', 'detail_1', 'single', 'single_0']);
    expect(program.array('weights')).toEqual({ type: 'vec4', size: 4 });
    expect(program.array('wrapped')).toEqual({ type: 'vec4', size: 4 });
    expect(program.array('detail')).toBeUndefined();
    expect(() => program.setTexture('detail', null, 1)).toThrow(RangeError);
    expect(program.has('detail_1')).toBe(true);
    expect(program.has('single_0')).toBe(true);
    expect(program.has('single')).toBe(false);
  });
});
