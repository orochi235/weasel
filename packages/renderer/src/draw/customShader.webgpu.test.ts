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
    'struct F { @size(16) v: f32 }',
    'struct U { u_f: array<F, 2> }',
    '@group(1) @binding(0) var<uniform> u: U;',
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return vec4f(u.u_f[1].v); }',
  ].join('\n') }) as WgpuProgram;
  program.lookupUniforms(['u_f']);
  const { ctx } = createRecorderCtx();
  const after = (uniforms: Record<string, ShaderUniform>): number[] => {
    resetOmittedUniforms(ctx, program, uniforms);
    setUniforms(ctx, program, 'fx', uniforms);
    const mirror = new Uint8Array(program.uploadBytes(0, 256));
    program.upload(mirror, 0, 0, 256);
    const slots = new Float32Array(mirror.buffer, 0, 8);
    return [slots[0], slots[4]];
  };
  const full = [1, 2];
  const lone = [9, 0];
  expect(after({ u_f: 9 })).toEqual(lone);
  expect(after({ u_f: full })).toEqual(full);
  expect(after({})).toEqual([0, 0]);
  expect(after({ u_f: full })).toEqual(full);
  expect(after({ u_f: 9 })).toEqual(lone);
});

it('writes a plain number to an int or uint uniform as one, and refuses a value of another type in dev', () => {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const program = gpu.createProgram({ wgsl: [
    'struct U { u_i: i32, u_u: u32, u_iv: vec2i, u_alpha: f32, u_color: vec4f }',
    '@group(1) @binding(0) var<uniform> u: U;',
    '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
    '@fragment fn fs() -> @location(0) vec4f { return u.u_color * u.u_alpha * f32(u.u_i) * f32(u.u_u) * f32(u.u_iv.x); }',
  ].join('\n') }) as WgpuProgram;
  program.lookupUniforms(['u_i', 'u_u', 'u_iv', 'u_alpha', 'u_color']);
  const { ctx } = createRecorderCtx();
  setUniforms(ctx, program, 'fx', { u_i: 3, u_u: 4, u_iv: [5, 6], u_alpha: 0.5 });
  const mirror = new Uint8Array(program.uploadBytes(0, 256));
  program.upload(mirror, 0, 0, 256);
  const view = new DataView(mirror.buffer);
  expect([view.getInt32(0, true), view.getUint32(4, true), view.getInt32(8, true), view.getInt32(12, true)]).toEqual([3, 4, 5, 6]);
  expect(view.getFloat32(16, true)).toBe(0.5);
  expect(() => setUniforms(ctx, program, 'fx', { u_color: 0.25 })).toThrow(TypeError);
  expect(() => setUniforms(ctx, program, 'fx', { u_alpha: [0.25, 0.75] })).toThrow(TypeError);
});
