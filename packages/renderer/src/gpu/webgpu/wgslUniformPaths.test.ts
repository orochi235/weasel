/** A WGSL program's uniforms written by member path (`lights[1].pos`), as GL names an active uniform. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebGPUDevice } from './WebGPUDevice';
import type { WgpuProgram } from './wgpuProgram';
import { wgslUniformNames } from './wgslNames';
import { resetOmittedUniforms, setUniforms } from '../../draw/customShader';
import type { DrawContext } from '../../draw/drawContext';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';

// Offsets under uniform layout rules: Light is 16 bytes (pos 0, radius 8, count 12), so lights spans 0–48;
// Ripple aligns to 16 (center 0, weights 16), at 48; Inner aligns to 16 as a uniform member, at 96.
const WGSL = `
  struct Light { pos: vec2f, radius: f32, count: i32 }
  struct Ripple { center: vec2f, weights: array<vec4f, 2> }
  struct Inner { scale: f32, flag: u32 }
  struct Params { lights: array<Light, 3>, ripple: Ripple, inner: Inner }
  @group(1) @binding(0) var<uniform> params: Params;
  @vertex fn vs(@location(0) p: vec2f) -> @builtin(position) vec4f { return vec4f(p, 0, 1); }
  @fragment fn fs() -> @location(0) vec4f { return vec4f(params.lights[0].pos, params.inner.scale, 1); }
`;

const ctx = {} as DrawContext;
let lap = 0;

function program(): WgpuProgram {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const p = gpu.createProgram({ wgsl: WGSL }) as WgpuProgram;
  p.lookupUniforms(wgslUniformNames(WGSL));
  return p;
}

/** The block's bytes as the next draw would upload them. */
function bytes(p: WgpuProgram): DataView {
  lap++;
  const mirror = new Uint8Array(p.uploadBytes(lap, 16));
  p.upload(mirror, 0, lap, 16);
  return new DataView(mirror.buffer);
}

describe('a WGSL program written through member paths', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { warn.mockRestore(); });

  it('writes each member of an array of records in its own type, at the first and last slot', () => {
    const p = program();
    setUniforms(ctx, p, 'paths', {
      'lights[0].pos': [1.5, 2.5], 'lights[0].radius': 3, 'lights[0].count': new Int32Array([-3]),
      'lights[2].pos': [7, 8], 'lights[2].radius': 9, 'lights[2].count': new Int32Array([11]),
    });
    const v = bytes(p);
    expect([v.getFloat32(0, true), v.getFloat32(4, true), v.getFloat32(8, true), v.getInt32(12, true)])
      .toEqual([1.5, 2.5, 3, -3]);
    expect(v.getFloat32(16, true)).toBe(0);
    expect([v.getFloat32(32, true), v.getFloat32(36, true), v.getFloat32(40, true), v.getInt32(44, true)])
      .toEqual([7, 8, 9, 11]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('writes an array member inside a record, whole and from one slot, and a plain nested struct', () => {
    const p = program();
    expect(p.array('ripple.weights')).toEqual({ type: 'vec4', size: 2 });
    expect(p.array('ripple.weights[1]')).toBeUndefined();
    setUniforms(ctx, p, 'paths', {
      'ripple.center': [4, 5], 'ripple.weights': [1, 2, 3, 4], 'inner.scale': 0.5, 'inner.flag': new Uint32Array([6]),
    });
    let v = bytes(p);
    expect([v.getFloat32(48, true), v.getFloat32(52, true)]).toEqual([4, 5]);
    expect([0, 1, 2, 3, 4].map((i) => v.getFloat32(64 + 4 * i, true))).toEqual([1, 2, 3, 4, 0]);
    expect([v.getFloat32(96, true), v.getUint32(100, true)]).toEqual([0.5, 6]);
    setUniforms(ctx, p, 'paths', { 'ripple.weights[1]': [9, 9, 9, 9] });
    v = bytes(p);
    expect(v.getFloat32(64, true)).toBe(1);
    expect(v.getFloat32(80, true)).toBe(9);
  });

  it('agrees across has, array and the setters on what a path names', () => {
    const p = program();
    expect(p.has('lights[1].radius')).toBe(true);
    expect(p.has('lights[3].pos')).toBe(false);
    expect(p.has('lights[0].nope')).toBe(false);
    expect(p.has('lights[01].pos')).toBe(false);
    expect(p.has('inner.scale.x')).toBe(false);
    expect(p.array('lights')).toEqual({ type: 'Light', size: 3 });
    expect(p.array('lights[1].pos')).toBeUndefined();
    const before = bytes(p);
    setUniforms(ctx, p, 'paths', { 'lights[3].pos': [1, 1] });
    expect(new Uint8Array(bytes(p).buffer)).toEqual(new Uint8Array(before.buffer));
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('names the per-member form when an array of records is written under its bare name', () => {
    const p = program();
    setUniforms(ctx, p, 'paths', { lights: [1, 2, 3, 4] });
    expect(String(warn.mock.calls[0]?.[0])).toContain('"lights[0].<member>"');
  });

  it('resets a member omitted on the next draw to zero', () => {
    const p = program();
    setUniforms(ctx, p, 'paths', { 'lights[2].pos': [7, 8], 'ripple.weights': [1, 2, 3, 4, 5, 6, 7, 8] });
    expect(bytes(p).getFloat32(32, true)).toBe(7);
    resetOmittedUniforms(ctx, p, {});
    const v = bytes(p);
    expect([v.getFloat32(32, true), v.getFloat32(36, true)]).toEqual([0, 0]);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => v.getFloat32(64 + 4 * i, true))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

it('uploads both vectors through a wrapper around an array', () => {
  const fake = fakeGpuDevice();
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const p = gpu.createProgram({ wgsl: `
    struct Weights { value: array<vec4f, 2> }
    struct Params { weights: Weights }
    @group(1) @binding(0) var<uniform> params: Params;
    @vertex fn vs(@location(0) pos: vec2f) -> @builtin(position) vec4f { return vec4f(pos, 0, 1); }
    @fragment fn fs() -> @location(0) vec4f { return params.weights.value[1]; }
  ` }) as WgpuProgram;
  p.lookupUniforms(['weights']);
  const weights = [1, 2, 3, 4, 5, 6, 7, 8];
  p.set('weights', 'vec4', weights);
  expect(Array.from(new Float32Array(bytes(p).buffer).slice(0, 8))).toEqual(weights);
  setUniforms(ctx, p, 'wrapped', { weights: [...weights].reverse() });
  expect(Array.from(new Float32Array(bytes(p).buffer).slice(0, 8))).toEqual([...weights].reverse());
});
