/** A module reading integer attributes its geometry lacks draws on a real device, reading each as (0, 0, 0, 1). */
import { afterAll, beforeEach, expect, it } from 'vitest';
import { parityDevice, releaseDevice, requireGpu } from '@weasel-js/renderer/testing/parityHarness';
import { openWebGPU } from './openWebGPU';

afterAll(() => releaseDevice());
beforeEach(requireGpu);

it('draws with the integer constant', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  const { device: gpu } = openWebGPU({ device: await parityDevice(), canvas, antialias: false });
  const program = gpu.createProgram({ wgsl: [
    'struct Out { @builtin(position) at: vec4f, @location(0) color: vec4f }',
    '@vertex fn vs(@location(0) a_position: vec2f, @location(1) i: vec4i, @location(2) u: vec4<u32>) -> Out {',
    '  let right = all(i == vec4i(0, 0, 0, 1)) && all(u == vec4u(0, 0, 0, 1));',
    '  return Out(vec4f(a_position, 0.0, 1.0), select(vec4f(1.0, 0.0, 0.0, 1.0), vec4f(0.0, 1.0, 0.0, 1.0), right));',
    '}',
    '@fragment fn fs(in: Out) -> @location(0) vec4f { return in.color; }',
  ].join('\n') });
  const geometry = gpu.createGeometry({
    vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array([-1, -1, 3, -1, -1, 3]), 'static'), stride: 8,
      attributes: [{ location: 0, components: 2, offset: 0 }] }],
    indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
  });
  gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 4, height: 4 }, clear: { color: true } });
  gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
  gpu.endPass();
  expect(Array.from(await gpu.readCanvas({ x: 1, y: 1, width: 1, height: 1 }))).toEqual([0, 255, 0, 255]);
  gpu.dispose?.();
});
