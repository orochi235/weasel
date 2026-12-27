/** Both backends apply one scissor, and one viewport, for a rect: its own copy, in whole pixels truncated toward zero, bottom-up. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GlTexture } from './webgl/glResources';
import type { WgpuTexture } from './webgpu/wgpuResources';
import type { GpuDevice } from './types';
import { normalizeScissor } from './scissor';

const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const FRAG = '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }\n';
const WGSL = [
  '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
  '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
].join('\n');
const full = { x: 0, y: 0, width: 8, height: 8 };

function devices() {
  const rec = createGLRecorder();
  const gl = new WebGLDevice(rec.gl);
  gl.beginFrame();
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  /** The scissor each backend last applied, bottom-up. */
  const applied = {
    gl: (): number[] | undefined => rec.calls.filter((c) => c.name === 'scissor').at(-1)?.args as number[] | undefined,
    gpu: (target: { height: number }): number[] | undefined => {
      const call = fake.passCalls.filter(([m]) => m === 'setScissorRect').at(-1) as number[] | undefined;
      if (!call) return undefined;
      const [, x, y, w, h] = call;
      return [x, target.height - y - h, w, h];
    },
  };
  return { gl, gpu, applied };
}

function drawOnce(device: GpuDevice): void {
  const program = device.createProgram({ glsl: { vert: VERT, frag: FRAG }, wgsl: WGSL });
  const geometry = device.createGeometry({
    vertexBuffers: [{ buffer: device.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
      attributes: [{ location: 0, components: 2, offset: 0 }] }],
    indexBuffer: device.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
  });
  device.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
}

describe('normalizeScissor', () => {
  it('truncates each of x, y, width and height toward zero, into a fresh rect', () => {
    const rect = { x: 1.7, y: -0.5, width: 3.9, height: 0.5 };
    const out = normalizeScissor(rect);
    expect(out).toEqual({ x: 1, y: -0, width: 3, height: 0 });
    expect(out).not.toBe(rect);
    expect(normalizeScissor(null)).toBeNull();
    expect(normalizeScissor(undefined)).toBeNull();
  });
});

describe('a scissor both backends apply', () => {
  it.each([
    ['a fractional origin', { x: 0, y: 0.5, width: 8, height: 1 }, [0, 0, 8, 1]],
    ['a fractional size', { x: 1, y: 2, width: 3.75, height: 2.5 }, [1, 2, 3, 2]],
    ['a fractional origin and size', { x: 2.9, y: 5.9, width: 1.5, height: 1.5 }, [2, 5, 1, 1]],
  ] as const)('selects the same pixels for %s', (_, scissor, want) => {
    const { gl, gpu, applied } = devices();
    for (const [name, device, read] of [['WebGL', gl, () => applied.gl()], ['WebGPU', gpu, applied.gpu]] as const) {
      const target = device.createTarget({ width: 8, height: 8 });
      device.beginPass({ target, viewport: full, scissor });
      expect([name, read(target)]).toEqual([name, want]);
      device.setScissor(full);
      device.setScissor(scissor);
      expect([name, read(target)]).toEqual([name, want]);
      device.endPass();
    }
  });

  it('writes no pixel, and so keeps the mipmaps, for a height under one pixel', () => {
    const { gl, gpu } = devices();
    for (const device of [gl, gpu]) {
      const target = device.createTarget({ width: 8, height: 8 });
      const color = target.color as GlTexture | WgpuTexture;
      device.generateMipmaps(color);
      device.beginPass({ target, viewport: full, scissor: { x: 0, y: 0, width: 8, height: 0.5 }, clear: { color: true } });
      drawOnce(device);
      device.endPass();
      expect(color.mipmapped).toBe(true);
    }
  });

  it.each([
    ['in bounds, then moved off the target', { x: 1, y: 1, width: 4, height: 4 }, { x: 100 }, false],
    ['off the target, then moved in bounds', { x: 100, y: 1, width: 4, height: 4 }, { x: 1 }, true],
  ] as const)('is the rect as accepted, for a draw under a scissor %s', (_, at, move, keepsMips) => {
    const { gl, gpu } = devices();
    for (const [name, device] of [['WebGL', gl], ['WebGPU', gpu]] as const) {
      for (const accept of ['beginPass', 'setScissor'] as const) {
        const target = device.createTarget({ width: 8, height: 8 });
        const color = target.color as GlTexture | WgpuTexture;
        device.generateMipmaps(color);
        const rect = { ...at };
        if (accept === 'beginPass') device.beginPass({ target, viewport: full, scissor: rect });
        else {
          device.beginPass({ target, viewport: full });
          device.setScissor(rect);
        }
        Object.assign(rect, move);
        drawOnce(device);
        device.endPass();
        expect([name, accept, color.mipmapped]).toEqual([name, accept, keepsMips]);
      }
    }
  });
});

describe('a viewport both backends apply', () => {
  it('is in whole pixels, truncated toward zero, and a copy of the rect', () => {
    const rec = createGLRecorder();
    const gl = new WebGLDevice(rec.gl);
    gl.beginFrame();
    const fake = fakeGpuDevice();
    fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
    const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
    for (const device of [gl, gpu]) {
      const target = device.createTarget({ width: 8, height: 8 });
      device.beginPass({ target, viewport: full });
      device.setViewport({ x: 1.7, y: 2.5, width: 3.9, height: 4.5 });
      device.endPass();
    }
    expect(rec.calls.filter((c) => c.name === 'viewport').at(-1)?.args).toEqual([1, 2, 3, 4]);
    // Top-down: 8 - 2 - 4.
    expect(fake.passCalls.filter(([m]) => m === 'setViewport').at(-1)).toEqual(['setViewport', 1, 2, 3, 4, 0, 1]);
  });
});
