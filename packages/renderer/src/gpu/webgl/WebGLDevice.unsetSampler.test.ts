import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../../testing/glRecorder';
import { PREMULTIPLIED } from '../blend';
import type { GlTexture } from './glResources';
import { WebGLDevice } from './WebGLDevice';

const VERT = '#version 300 es\nin vec2 a_position;\nvoid main() { gl_Position = vec4(a_position, 0.0, 1.0); }\n';
const FRAG = '#version 300 es\nprecision highp float;\nuniform sampler2D u_a;\nuniform sampler2D u_b[2];\nuniform vec4 u_color;\n'
  + 'out vec4 o;\nvoid main() { o = texture(u_a, vec2(0.0)) + texture(u_b[1], vec2(0.0)) + u_color; }\n';

/** A recorder whose programs report the uniforms `FRAG` declares, as a driver does after the link. */
function reporting() {
  const rec = createGLRecorder();
  const active = [
    { name: 'u_color', size: 1, type: 0x8B52 },
    { name: 'u_a', size: 1, type: 0x8B5E },
    { name: 'u_b[0]', size: 2, type: 0x8B5E },
    { name: 'u_id', size: 1, type: 0x8B52 },
  ];
  const gl = new Proxy(rec.gl, {
    get: (target, name) => {
      if (name === 'getProgramParameter') {
        return (_: WebGLProgram, pname: number) => (pname === target.ACTIVE_UNIFORMS ? active.length : true);
      }
      if (name === 'getActiveUniform') return (_: WebGLProgram, i: number) => active[i];
      return Reflect.get(target, name);
    },
  });
  return { rec, gpu: new WebGLDevice(gl) };
}

describe('WebGLDevice samplers nothing set', () => {
  it('samples the unset texel, as WebGPU does, rather than whatever unit 0 holds', () => {
    const { rec, gpu } = reporting();
    gpu.beginFrame();
    const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } });
    const pixels = { width: 1, height: 1, data: new Uint8Array(4) };
    const stale = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, pixels) as GlTexture;
    const b = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, pixels) as GlTexture;
    // Another draw left a texture on unit 0.
    gpu.cache.bindTextures([stale], [], () => { throw new Error('every texture here samples'); });
    program.lookupUniformArrays(new Map([['u_b', { type: 'sampler2D', size: 2 }]]));
    program.setTexture('u_b', b, 1);
    const vertices = gpu.createBuffer('vertex', new Float32Array(6), 'static');
    const indices = gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static');
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: vertices, stride: 0, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: indices, indexFormat: 'uint32',
    });
    rec.reset();
    gpu.draw({ program, blend: PREMULTIPLIED, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    const unset = rec.calls.find((c) => c.name === 'createTexture')!.result;
    const made = rec.calls.map((c) => c.name).lastIndexOf('texParameteri');
    const units = rec.calls.slice(made).filter((c) => c.name === 'activeTexture' || c.name === 'bindTexture')
      .map((c) => (c.name === 'activeTexture' ? `unit ${(c.args[0] as number) - rec.gl.TEXTURE0}` : c.args[1]));
    // The unset texel's upload leaves unit 0 empty, then each unit is bound: 0 already active.
    expect(units).toEqual([null, unset, 'unit 1', unset, 'unit 2', b.handle]);
  });
});

it('makes a new unset texel on a restored context, and only then', () => {
  const { rec, gpu } = reporting();
  const frame = (): unknown[] => {
    gpu.beginFrame();
    const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } });
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 0, attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    rec.reset();
    gpu.draw({ program, blend: PREMULTIPLIED, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    return rec.calls.filter((c) => c.name === 'createTexture').map((c) => c.result);
  };
  const [first] = frame();
  expect(rec.gl.isTexture(first as WebGLTexture)).toBe(true);
  expect(frame()).toEqual([]);
  rec.gl.canvas.dispatchEvent(new Event('webglcontextlost'));
  rec.gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(rec.gl.isTexture(first as WebGLTexture)).toBe(false);
  expect(frame()).toHaveLength(1);
});

describe('WebGLDevice setTexture by name', () => {
  it('reads a bracketed sampler element, refuses one past the sampler, and ignores a numeric array', () => {
    const rec = createGLRecorder();
    const active = [
      { name: 'u_a', size: 1, type: 0x8B5E },
      { name: 'u_b[0]', size: 2, type: 0x8B5E },
      { name: 'u_ripples[0]', size: 2, type: 0x8B52 },
    ];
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
    const program = gpu.createProgram({ glsl: { vert: VERT, frag: FRAG } });
    const tex = gpu.createTexture('rgba8', { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, { width: 1, height: 1, data: new Uint8Array(4) });
    program.lookupUniformArrays(new Map([
      ['u_b', { type: 'sampler2D', size: 2 }],
      ['u_ripples', { type: 'vec4', size: 2 }],
    ]));
    program.lookupUniforms(['u_a']);
    program.setTexture('u_b[1]', tex);
    program.setTexture('u_a[0]', tex);
    expect(() => program.setTexture('u_b[9]', tex)).toThrow(RangeError);
    expect(() => program.setTexture('u_b[1]', tex, 1)).toThrow(RangeError);
    program.setTexture('u_ripples', tex);
    program.setTexture('u_ripples', tex, 5);
  });
});
