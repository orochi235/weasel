import { describe, expect, it } from 'vitest';
import { checkUniformType, isUniformType, uniformTypeAccepts } from './uniformTypes';

describe('isUniformType', () => {
  it('knows the uniform types, and not a type named like an Object.prototype member', () => {
    expect(isUniformType('vec4')).toBe(true);
    expect(isUniformType('sampler2D')).toBe(false);
    for (const name of ['constructor', 'toString', '__proto__', 'valueOf']) expect(isUniformType(name)).toBe(false);
  });
});

describe('uniformTypeAccepts', () => {
  it('takes the declared type, under either spelling of a square matrix', () => {
    expect(uniformTypeAccepts('vec4', 'vec4')).toBe(true);
    expect(uniformTypeAccepts('mat3x3', 'mat3')).toBe(true);
    expect(uniformTypeAccepts('mat4', 'mat4x4')).toBe(true);
  });

  it('refuses another type, a vector for a scalar or a scalar for a vector included', () => {
    expect(uniformTypeAccepts('float', 'vec2')).toBe(false);
    expect(uniformTypeAccepts('vec4', 'float')).toBe(false);
    expect(uniformTypeAccepts('int', 'float')).toBe(false);
    expect(uniformTypeAccepts('mat3', 'mat4')).toBe(false);
    expect(uniformTypeAccepts('Light', 'vec4')).toBe(false);
  });

  it('takes a bool uniform from an int, uint or float write of its width, as GL does', () => {
    for (const w of ['int', 'uint', 'float', 'bool'] as const) expect(uniformTypeAccepts('bool', w)).toBe(true);
    for (const w of ['ivec3', 'uvec3', 'vec3', 'bvec3'] as const) expect(uniformTypeAccepts('bvec3', w)).toBe(true);
    expect(uniformTypeAccepts('bvec3', 'vec2')).toBe(false);
  });
});

describe('checkUniformType', () => {
  it('throws a TypeError for a mismatch, and checks nothing for an unknown declaration', () => {
    expect(() => checkUniformType('u_alpha', 'vec2', { type: 'float', array: false }, 2)).toThrow(TypeError);
    expect(() => checkUniformType('u_alpha', 'vec2', undefined, 2)).not.toThrow();
  });

  it('takes one element for a lone uniform, and any number for an array', () => {
    expect(() => checkUniformType('u_alpha', 'float', { type: 'float', array: false }, 2)).toThrow(TypeError);
    expect(() => checkUniformType('u_alpha', 'float', { type: 'float', array: false }, 1)).not.toThrow();
    expect(() => checkUniformType('u_alpha', 'float', { type: 'float', array: true }, 5)).not.toThrow();
    expect(() => checkUniformType('u_m', 'mat3', { type: 'mat3x3', array: false }, 9)).not.toThrow();
  });
});
