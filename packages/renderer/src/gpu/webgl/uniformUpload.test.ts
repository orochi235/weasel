import { expect, it } from 'vitest';
import { setUniforms } from '../../draw/customShader';
import type { DrawContext } from '../../draw/drawContext';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

it('uploads bool arrays so any nonzero component is true: ints as ints, the rest as floats', () => {
  const rec = createGLRecorder({ activeUniforms: [{ name: 'flags[0]', size: 2, type: 0x8B56 }] });
  const gpu = new WebGLDevice(rec.gl);
  const program = gpu.createProgram({ glsl: {
    vert: '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }',
    frag: '#version 300 es\nprecision highp float; uniform bool flags[2]; out vec4 o;\n'
      + 'void main() { o = vec4(float(flags[0]) + float(flags[1])); }',
  } }, { reflectUniforms: true, ids: false });
  for (const flags of [[0.5, 0], new Float32Array([0.5, 0]), new Int32Array([-1, 0]), new Uint32Array([1, 0])]) {
    rec.reset();
    program.set('flags', 'bool', flags);
    setUniforms({} as DrawContext, program, 'flags', { flags });
    const uploads = rec.calls.filter((call) => call.name === (flags instanceof Int32Array ? 'uniform1iv' : 'uniform1fv'));
    expect(uploads.map((call) => Array.from(call.args[1] as ArrayLike<number>))).toEqual([Array.from(flags), Array.from(flags)]);
  }
  rec.reset();
  program.set('flags', 'uint', [1, 0]);
  expect(rec.calls.some((call) => call.name === 'uniform1uiv')).toBe(true);
});
