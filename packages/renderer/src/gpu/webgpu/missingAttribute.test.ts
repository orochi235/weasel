/** An attribute the geometry lacks reads as (0, 0, 0, 1) in the type the program declares it. */
import { expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';
import { WebGPUDevice } from './WebGPUDevice';

it('feeds each missing input the constant of its own base type', () => {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const written = vi.spyOn(fake.device.queue, 'writeBuffer');
  const made = vi.spyOn(fake.device, 'createRenderPipeline');
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const [, , constants] = written.mock.calls[0];
  const { buffer } = constants as Uint32Array<ArrayBuffer>;
  expect(Array.from(new Float32Array(buffer, 0, 4))).toEqual([0, 0, 0, 1]);
  expect(Array.from(new Int32Array(buffer, 16, 4))).toEqual([0, 0, 0, 1]);
  expect(fake.buffers.some((b) => b.desc.size === 32)).toBe(true);

  const program = gpu.createProgram({ wgsl: [
    '@vertex fn vs(@location(0) a_position: vec2f, @location(1) f: f32, @location(2) i: i32, @location(3) u: vec2<u32>)',
    '  -> @builtin(position) vec4f { return vec4f(a_position, f, f32(i) + f32(u.x)); }',
    '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }',
  ].join('\n') });
  const geometry = gpu.createGeometry({
    vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
      attributes: [{ location: 0, components: 2, offset: 0 }] }],
    indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
  });
  gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
  expect(gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3)).toBe(true);
  gpu.endPass();
  const buffers = [...made.mock.calls.at(-1)![0].vertex.buffers!];
  expect([...buffers.at(-1)!.attributes]).toEqual([
    { shaderLocation: 1, format: 'float32x4', offset: 0 },
    { shaderLocation: 2, format: 'sint32x4', offset: 16 },
    { shaderLocation: 3, format: 'uint32x4', offset: 16 },
  ]);
});
