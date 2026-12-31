import { expect, it } from 'vitest';
import { setUniforms } from '../../draw/customShader';
import type { DrawContext } from '../../draw/drawContext';
import { createGLRecorder } from '../../testing/glRecorder';
import { WebGLDevice } from './WebGLDevice';

const vert = '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }';
const frag = `#version 300 es
precision highp float;
struct Scalar { float value; };
struct Tint { vec4 value; };
struct Matrix { mat3 value; };
struct Weights { vec4 value[2]; };
struct Nested { Tint tint; };
struct Multiple { vec4 used; vec4 unused; };
uniform Scalar a;
uniform Tint b[2];
uniform Matrix c;
uniform Weights d;
uniform Nested e;
uniform Multiple f;
out vec4 o;
void main() { o = b[0].value + b[1].value + d.value[0] + d.value[1] + e.tint.value + f.used + vec4(a.value + c.value[0][0]); }
`;

it.each([false, true])('writes single-member wrappers with reflection %s', (reflectUniforms) => {
  const rec = createGLRecorder({ activeUniforms: [
    { name: 'a.value', size: 1, type: 0x1406 },
    { name: 'b[0].value', size: 1, type: 0x8B52 },
    { name: 'b[1].value', size: 1, type: 0x8B52 },
    { name: 'c.value', size: 1, type: 0x8B5B },
    { name: 'd.value[0]', size: 2, type: 0x8B52 },
    { name: 'e.tint.value', size: 1, type: 0x8B52 },
    { name: 'f.used', size: 1, type: 0x8B52 },
  ] });
  const gpu = new WebGLDevice(rec.gl);
  const program = gpu.createProgram({ glsl: { vert, frag } }, { reflectUniforms, ids: false });
  if (!reflectUniforms) program.lookupUniforms(['a', 'b', 'c', 'd', 'e', 'f']);
  expect(program.uniformType?.('a')).toBe('float');
  expect(program.uniformType?.('c')).toBe('mat3');
  expect(program.uniformType?.('e')).toBe('vec4');
  expect(program.uniformType?.('f')).toBeUndefined();
  expect(program.array('b')).toEqual({ type: 'vec4', size: 2 });
  expect(program.array('d')).toEqual({ type: 'vec4', size: 2 });
  const values = [1, 2, 3, 4, 5, 6, 7, 8];
  rec.reset();
  setUniforms({} as DrawContext, program, 'wrappers', { b: values, d: values, e: values.slice(0, 4) });
  expect(rec.calls.filter((call) => call.name === 'uniform4fv')).toHaveLength(5);
});
