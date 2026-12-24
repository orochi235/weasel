import { expect, it } from 'vitest';
import { WebGPUDevice } from '../gpu/webgpu/WebGPUDevice';
import type { WgpuProgram } from '../gpu/webgpu/wgpuProgram';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { createRecorderCtx } from '../testing/recorderCtx';
import type { ShaderUniform } from '../shaders/registerProgram';
import { resetOmittedUniforms, setUniforms } from './customShader';

it('leaves no slot of an array an earlier draw filled, for a lone number or for nothing', () => {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const program = gpu.createProgram({ wgsl: [
    'struct U { u_f: array<vec4f, 2> }',
    '@group(1) @binding(0) var<uniform> u: U;',
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return u.u_f[1]; }',
  ].join('\n') }) as WgpuProgram;
  program.lookupUniforms(['u_f']);
  const { ctx } = createRecorderCtx();
  const after = (uniforms: Record<string, ShaderUniform>): number[] => {
    resetOmittedUniforms(ctx, program, uniforms);
    setUniforms(ctx, program, 'fx', uniforms);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    return Array.from(new Float32Array(mirror.buffer, 0, 8));
  };
  const full = [1, 2, 3, 4, 5, 6, 7, 8];
  const lone = [9, 0, 0, 0, 0, 0, 0, 0];
  expect(after({ u_f: 9 })).toEqual(lone);
  expect(after({ u_f: full })).toEqual(full);
  expect(after({})).toEqual(new Array(8).fill(0));
  expect(after({ u_f: full })).toEqual(full);
  expect(after({ u_f: 9 })).toEqual(lone);
});
