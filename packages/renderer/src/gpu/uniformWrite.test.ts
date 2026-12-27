/** A uniform write is checked against what the program declares, alike on both backends. */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WebGLDevice } from './webgl/WebGLDevice';
import { WebGPUDevice } from './webgpu/WebGPUDevice';
import type { GpuProgram } from './types';

const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const FRAG = '#version 300 es\nprecision highp float;\nuniform float u_alpha;\nuniform vec4 u_color;\nuniform mat3 u_m;\n'
  + 'uniform vec4 u_weights[2];\nout vec4 o;\nvoid main() { o = u_color * u_alpha + u_weights[1] + vec4(u_m[0], 0.0); }\n';
const WGSL = [
  'struct U { u_alpha: f32, u_color: vec4f, u_m: mat3x3f, u_weights: array<vec4f, 2> }',
  '@group(1) @binding(0) var<uniform> u: U;',
  '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0.0, 1.0); }',
  '@fragment fn fs() -> @location(0) vec4f { return u.u_color * u.u_alpha + u.u_weights[1] + vec4f(u.u_m[0], 0.0); }',
].join('\n');
const NAMES = ['u_alpha', 'u_color', 'u_m', 'u_weights'];

/** A WebGL program whose link reports `active`, and the uniform calls made since `rec.reset()`. */
function webgl(active: readonly { name: string; size: number; type: number }[]) {
  const rec = createGLRecorder();
  const gl = new Proxy(rec.gl, {
    get: (target, name) => {
      if (name === 'getProgramParameter') {
        return (_: WebGLProgram, pname: number) => (pname === target.ACTIVE_UNIFORMS ? active.length : true);
      }
      if (name === 'getActiveUniform') return (_: WebGLProgram, i: number) => active[i];
      return Reflect.get(target, name);
    },
  });
  const gpu = new WebGLDevice(gl);
  gpu.beginFrame();
  const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } }, { ids: false });
  program.lookupUniforms(NAMES);
  rec.reset();
  return { program, wrote: () => rec.calls.filter((c) => c.name.startsWith('uniform')).length };
}

function reportingGl() {
  const { gl } = createGLRecorder();
  return webgl([
    { name: 'u_alpha', size: 1, type: gl.FLOAT },
    { name: 'u_color', size: 1, type: gl.FLOAT_VEC4 },
    { name: 'u_m', size: 1, type: gl.FLOAT_MAT3 },
    { name: 'u_weights[0]', size: 2, type: gl.FLOAT_VEC4 },
    { name: 'u_flag', size: 1, type: gl.BOOL },
  ]);
}

function webgpu() {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  const program = gpu.createProgram({ wgsl: WGSL });
  program.lookupUniforms(NAMES);
  const bytes = () => {
    const blocks = (program as unknown as { blocks: { block: { bytes: ArrayBuffer } }[] }).blocks;
    return Array.from(new Uint8Array(blocks[0].block.bytes));
  };
  let before = bytes();
  return {
    program,
    wrote: () => {
      const now = bytes();
      const changed = now.some((b, i) => b !== before[i]) ? 1 : 0;
      before = now;
      return changed;
    },
  };
}

const backends: [string, () => { program: GpuProgram; wrote: () => number }][] = [['WebGL', reportingGl], ['WebGPU', webgpu]];

describe.each(backends)('a uniform write on %s', (_, open) => {
  it('refuses more than one element to a uniform that is no array, changing nothing', () => {
    const { program, wrote } = open();
    expect(() => program.set('u_alpha', 'float', [0.25, 0.75])).toThrow(TypeError);
    expect(wrote()).toBe(0);
  });

  it('refuses a type other than the declared one, changing nothing', () => {
    const { program, wrote } = open();
    expect(() => program.set('u_color', 'float', [0.25])).toThrow(TypeError);
    expect(() => program.set('u_alpha', 'vec2', [0.25, 0.5])).toThrow(TypeError);
    expect(() => program.set('u_m', 'mat4', new Float32Array(16))).toThrow(TypeError);
    expect(wrote()).toBe(0);
  });

  it('takes the declared type, either spelling of a square matrix, and an array past its end', () => {
    const { program, wrote } = open();
    program.set('u_alpha', 'float', [0.25]);
    expect(wrote()).toBeGreaterThan(0);
    program.set('u_m', 'mat3x3', [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(wrote()).toBeGreaterThan(0);
    program.set('u_weights', 'vec4', new Float32Array(12).fill(1));
    expect(wrote()).toBeGreaterThan(0);
    program.lookupUniforms(['u_weights[1]']);
    program.set('u_weights[1]', 'vec4', [2, 2, 2, 2]);
    expect(wrote()).toBeGreaterThan(0);
    expect(() => program.set('u_weights[1]', 'float', [2])).toThrow(TypeError);
  });

  it('reports each declared type', () => {
    const { program } = open();
    expect(NAMES.map((n) => program.uniformType?.(n))).toEqual(['float', 'vec4', 'mat3', 'vec4']);
    expect(program.uniformType?.('u_weights[1]')).toBe('vec4');
    expect(program.uniformType?.('u_weights[0]')).toBe('vec4');
    for (const name of ['u_missing', 'u_weights[2]', 'u_alpha[0]']) expect(program.uniformType?.(name)).toBeUndefined();
  });
});

describe('a WebGL uniform write', () => {
  it('takes a bool uniform from an int or float write, as GL does', () => {
    const { program, wrote } = reportingGl();
    program.lookupUniforms(['u_flag']);
    program.set('u_flag', 'int', [1]);
    program.set('u_flag', 'float', [1]);
    expect(wrote()).toBe(2);
  });

  it('checks nothing where the context reports no uniforms', () => {
    const { program, wrote } = webgl([]);
    program.set('u_alpha', 'float', [0.25, 0.75]);
    expect(wrote()).toBe(1);
    expect(program.uniformType?.('u_alpha')).toBeUndefined();
  });
});
