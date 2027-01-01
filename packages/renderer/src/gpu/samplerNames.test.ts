/** `has` answers for a sampler name exactly as `setTexture` stores a texture through it, on both backends. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { WgpuProgram } from './webgpu/wgpuProgram';
import type { GpuProgram, GpuTexture } from './types';

const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const FRAG = '#version 300 es\nprecision highp float;\nuniform sampler2D u_tex;\nuniform sampler2D u_layers[2];\n'
  + 'out vec4 o;\nvoid main() { o = texture(u_tex, vec2(0.0)) + texture(u_layers[1], vec2(0.0)); }\n';
const SAMPLER_2D = 0x8B5E;

function wgsl(layers: readonly number[]): string {
  const lines: string[] = [];
  let binding = 0;
  for (const name of [...layers.map((i) => `u_layers_${i}`), 'u_tex']) {
    lines.push(`@group(1) @binding(${binding++}) var ${name}: texture_2d<f32>;`);
    lines.push(`@group(1) @binding(${binding++}) var ${name}_sampler: sampler;`);
  }
  const sum = [...layers.map((i) => `u_layers_${i}`), 'u_tex']
    .map((name) => `textureSample(${name}, ${name}_sampler, vec2f(0.0))`).join(' + ');
  lines.push('@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }');
  lines.push(`@fragment fn fs() -> @location(0) vec4f { return ${sum}; }`);
  return lines.join('\n');
}

/** A WebGL program whose link reports `u_tex` and a `u_layers` of `linked` elements, as a driver does. */
function glProgram(linked = 2): { program: GpuProgram; bound: (t: GpuTexture) => boolean; texture: GpuTexture } {
  const rec = createGLRecorder();
  const active = [{ name: 'u_tex', size: 1, type: SAMPLER_2D }, { name: 'u_layers[0]', size: linked, type: SAMPLER_2D }];
  const gl = new Proxy(rec.gl, {
    get: (target, name) => {
      if (name === 'getProgramParameter') {
        return (_: WebGLProgram, pname: number) => (pname === target.ACTIVE_UNIFORMS ? active.length : true);
      }
      if (name === 'getActiveUniform') return (_: WebGLProgram, i: number) => active[i];
      if (name === 'getUniformLocation') {
        return (program: WebGLProgram, uniform: string) => uniform === 'u_tex[0]' ? null : target.getUniformLocation(program, uniform);
      }
      return Reflect.get(target, name);
    },
  });
  const gpu = new WebGLDevice(gl);
  gpu.beginFrame();
  const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } }, { ids: false });
  const texture = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' },
    { width: 1, height: 1, data: null });
  const textures = (program as unknown as { textures: readonly (GpuTexture | null)[] }).textures;
  return { program, texture, bound: (t) => textures.includes(t) };
}

function wgpuProgram(layers: readonly number[] = [0, 1]): { program: GpuProgram; bound: (t: GpuTexture) => boolean; texture: GpuTexture } {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const program = gpu.createProgram({ wgsl: wgsl(layers) });
  const texture = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' },
    { width: 1, height: 1, data: null });
  const boundTextures = (program as unknown as { boundTextures(g: number, a: ReadonlySet<unknown>): unknown[] }).boundTextures;
  return { program, texture, bound: (t) => boundTextures.call(program, 1, new Set()).includes(t) };
}

/** Whether `setTexture(name, …, index)` stores the texture, a RangeError counting as no. */
function binds(make: typeof glProgram, lookups: readonly string[], name: string, index?: number): boolean {
  const { program, texture, bound } = make();
  program.lookupUniforms(lookups);
  try {
    program.setTexture(name, texture, index);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    return false;
  }
  return bound(texture);
}

function has(make: typeof glProgram, lookups: readonly string[], name: string): boolean {
  const { program } = make();
  program.lookupUniforms(lookups);
  return program.has(name);
}

const backends = [['WebGL', () => glProgram()], ['WebGPU', () => wgpuProgram()]] as const;

describe('a sampler name', () => {
  it.each([
    [['u_layers'], 'u_layers[1]', true],
    [['u_layers'], 'u_layers', true],
    [['u_layers'], 'u_layers[2]', false],
    [['u_layers[0]'], 'u_layers', true],
    [['u_layers[0]'], 'u_layers[0]', true],
    [['u_layers[0]'], 'u_layers[1]', true],
    [['u_layers[1]'], 'u_layers[1]', true],
    [['u_layers[1]'], 'u_layers', false],
    [['u_tex'], 'u_tex', true],
    [['u_tex'], 'u_tex[0]', true],
    [['u_tex[0]'], 'u_tex', true],
    [['u_tex'], 'u_tex[1]', false],
    [[], 'u_tex', false],
    [[], 'u_layers[1]', false],
  ] as const)('looked up as %j: has(%s) is %s, as setTexture binds through it, on both backends', (lookups, name, want) => {
    for (const [backend, make] of backends) {
      expect([backend, has(make, lookups, name), binds(make, lookups, name)]).toEqual([backend, want, want]);
    }
  });

  it('looked up as slot zero, admits an indexed write through its base name on both backends', () => {
    for (const [backend, make] of backends) {
      expect([backend, binds(make, ['u_layers[0]'], 'u_layers', 1)]).toEqual([backend, true]);
      expect([backend, binds(make, ['u_layers[1]'], 'u_layers', 1)]).toEqual([backend, true]);
      expect([backend, binds(make, ['u_layers[1]'], 'u_layers', 0)]).toEqual([backend, false]);
    }
  });

  it('still throws for an index outside the sampler', () => {
    for (const [, make] of backends) {
      const { program, texture } = make();
      program.lookupUniforms(['u_layers']);
      expect(() => program.setTexture('u_layers', texture, 2)).toThrow(RangeError);
      expect(() => program.setTexture('u_layers[1]', texture, 1)).toThrow(RangeError);
      expect(program.has('u_layers[-1]')).toBe(false);
      expect(() => program.setTexture('u_layers[-1]', texture)).toThrow(RangeError);
    }
  });

  it.each(['01', ' 1 ', '1e0', '0x1'])('rejects the noncanonical subscript [%s]', (index) => {
    for (const [, make] of backends) {
      const { program, texture } = make();
      program.lookupUniforms(['u_layers']);
      const name = `u_layers[${index}]`;
      expect(program.has(name)).toBe(false);
      expect(program.uniformType?.(name)).toBeUndefined();
      expect(() => program.setTexture(name, texture)).toThrow(RangeError);
    }
  });

  it('reflects sampler declarations independently of lookup', () => {
    for (const [, make] of backends) {
      const { program } = make();
      const names = ['u_layers', 'u_layers[1]', 'u_layers[2]', 'u_tex', 'u_tex[0]'];
      const types = ['sampler2D', 'sampler2D', undefined, 'sampler2D', undefined];
      expect(names.map((name) => program.uniformType?.(name))).toEqual(types);
      program.lookupUniforms(['u_layers', 'u_tex']);
      expect(names.map((name) => program.uniformType?.(name))).toEqual(types);
    }
    const { program } = wgpuProgram([0, 2]);
    expect(program.uniformType?.('u_layers[1]')).toBeUndefined();
    expect(program.uniformType?.('u_layers[2]')).toBe('sampler2D');
  });

  it('on WebGPU, names no uniform at a hole in a numbered run', () => {
    const make = () => wgpuProgram([0, 2]);
    expect(has(make, ['u_layers'], 'u_layers[1]')).toBe(false);
    expect(binds(make, ['u_layers'], 'u_layers[1]')).toBe(false);
    expect(has(make, ['u_layers'], 'u_layers[2]')).toBe(true);
    expect(binds(make, ['u_layers'], 'u_layers[2]')).toBe(true);
  });

  it('on WebGL, names no uniform at a declared element past the linked size', () => {
    const { program, texture, bound } = glProgram(2);
    program.lookupUniformArrays(new Map([['u_layers', { type: 'sampler2D', size: 4 }]]));
    expect(program.has('u_layers[3]')).toBe(false);
    program.setTexture('u_layers[3]', texture);
    expect(bound(texture)).toBe(false);
    expect(program.has('u_layers[1]')).toBe(true);
    program.setTexture('u_layers[1]', texture);
    expect(bound(texture)).toBe(true);
  });
});

it.each([
  [['colors'], [1, 2, 3, 4], 1],
  [['colors[0]'], [1, 2, 3, 4], 1],
  [['colors[1]'], [0, 2, 0, 0], 1],
  [['colors[1]', 'colors[2]'], [0, 2, 3, 0], 2],
  [['colors[1]', 'colors[3]'], [0, 2, 0, 4], 2],
] as const)('limits bulk writes to lookups %j', (lookups, want, writes) => {
  const rec = createGLRecorder({ activeUniforms: [{ name: 'colors[0]', size: 4, type: 0x8B52 }] });
  const gl = new Proxy(rec.gl, {
    get(target, key) {
      if (key === 'getUniformLocation') return (program: WebGLProgram, name: string) =>
        /^colors(?:\[[0-3]\])?$/.test(name) ? target.getUniformLocation(program, name) : null;
      return Reflect.get(target, key);
    },
  });
  const glProgram = new WebGLDevice(gl).createProgram({ glsl: { vert: VERT, frag: `
    #version 300 es
    precision highp float;
    uniform vec4 colors[4];
    out vec4 o;
    void main() { o = colors[0] + colors[1]; }
  ` } }, { ids: false });
  const fake = fakeGpuDevice();
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const webgpu = gpu.createProgram({ wgsl: `
    struct Params { colors: array<vec4f, 4> }
    @group(1) @binding(0) var<uniform> params: Params;
    @vertex fn vs(@location(0) pos: vec2f) -> @builtin(position) vec4f { return vec4f(pos, 0, 1); }
    @fragment fn fs() -> @location(0) vec4f { return params.colors[0] + params.colors[1]; }
  ` }) as WgpuProgram;
  for (const program of [glProgram, webgpu]) {
    program.lookupUniforms(lookups);
    const start = lookups[0] === 'colors[1]' ? 1 : 0;
    const data = Float32Array.from([99, 1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0]);
    program.set(`colors[${start}]`, 'vec4', data, 1 + start * 4, (4 - start) * 4);
  }
  expect(rec.calls.filter((call) => call.name === 'uniform4fv')).toHaveLength(writes);
  const mirror = new Uint8Array(webgpu.uploadBytes(0, 16));
  webgpu.upload(mirror, 0, 0, 16);
  const values = Array.from(new Float32Array(mirror.buffer));
  expect(values.filter((_, i) => i % 4 === 0)).toEqual(want);
});
