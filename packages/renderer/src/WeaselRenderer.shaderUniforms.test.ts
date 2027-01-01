/**
 * Array uniforms written from one value, and programs recompiled when their
 * module-level source is re-registered.
 *
 * The recorder answers every `getUniformLocation` with a fresh number, so an
 * upload aimed at the right location proves only that the renderer asked for
 * that name — `array-uniforms.browser.test.ts` is what proves the pixels.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createGLRecorder, type GLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import { registerProgram, _resetProgramRegistryForTests, type ShaderProgramHandle, type ShaderUniform } from './shaders/registerProgram';
import type { DrawCommand } from './DrawCommand';

function frag(decls: string, body = 'outColor = vec4(1.0);'): string {
  return `#version 300 es
precision highp float;
${decls}
out vec4 outColor;
void main() { ${body} }
`;
}

function shader(program: ShaderProgramHandle, uniforms: Record<string, ShaderUniform>): DrawCommand {
  return { kind: 'shader', program, uniforms, bounds: { x: 0, y: 0, width: 10, height: 10 } };
}

/** The location the recorder handed back for `name`, most recent first. */
function locationOf(rec: GLRecorder, name: string): unknown {
  const call = [...rec.calls].reverse().find((c) => c.name === 'getUniformLocation' && c.args[1] === name);
  if (!call) throw new Error(`nobody asked for ${name}`);
  return call.result;
}

/** Calls to `fn` since the last {@link mark}. */
function uploads(rec: GLRecorder, fn: string) {
  return rec.calls.slice(since).filter((c) => c.name === fn);
}

let since = 0;
function mark(): void { since = rec.calls.length; }

let rec: GLRecorder;
let r: WeaselRenderer;
beforeEach(() => {
  _resetProgramRegistryForTests();
  rec = createGLRecorder({ activeUniforms: [
    { name: 'u_flags[0]', type: 35670, size: 2 },
    { name: 'u_ripples[0]', type: 35665, size: 8 },
    { name: 'u_f[0]', type: 5126, size: 4 },
    { name: 'u_floatPair[0]', type: 5126, size: 2 },
    { name: 'u_intPair[0]', type: 5124, size: 2 },
    { name: 'u_i[0]', type: 5124, size: 4 },
    { name: 'u_pts[0]', type: 35664, size: 4 },
    { name: 'u_ms[0]', type: 35675, size: 2 },
    { name: 'u_offsets[0]', type: 35664, size: 1 },
    { name: 'u_v[0]', type: 35664, size: 3 },
    { name: 'u_c[0]', type: 35666, size: 2 },
    { name: 'u_iv[0]', type: 35667, size: 2 },
    { name: 'u_u[0]', type: 5125, size: 2 },
    { name: 'u_m[0]', type: 35674, size: 2 },
    { name: 'u_m4[0]', type: 35676, size: 2 },
    { name: 'u_n', type: 5124, size: 1 },
    { name: 'u_cell', type: 35667, size: 1 },
    { name: 'u_mask', type: 36296, size: 1 },
    { name: 'u_a', type: 5126, size: 1 },
    { name: 'u_b', type: 5126, size: 1 },
    { name: 'weasel_colorMatrix', type: 35676, size: 1 },
  ] });
  since = 0;
  r = new WeaselRenderer({ gl: rec.gl, width: 10, height: 10, dpr: 1 });
});
afterEach(() => { _resetProgramRegistryForTests(); });

describe('array uniforms', () => {
  it('uploads a Float32Array to the array base in one call', () => {
    const h = registerProgram('arr-vec3', { glsl: { frag: frag('uniform vec3 u_ripples[8];') } });
    r.registerProgram(h);
    const data = new Float32Array(24).map((_, i) => i);
    mark();
    r.render([shader(h, { u_ripples: data })]);

    const calls = uploads(rec, 'uniform3fv');
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0]).toBe(locationOf(rec, 'u_ripples[0]'));
    expect(Array.from(calls[0].args[1] as Float32Array)).toEqual(Array.from(data));
  });

  it.each([1, 2])('rejects incompatible typed uniform arrays with %s elements', (size) => {
    const h = registerProgram('arr-cross', { glsl: { frag: frag('uniform float u_floatPair[2];\nuniform int u_intPair[2];') } });
    r.registerProgram(h);
    mark();
    expect(() => r.render([shader(h, { u_floatPair: new Uint32Array(size).fill(1) })])).toThrow(/declared float/);
    expect(() => r.render([shader(h, { u_intPair: new Float32Array(size).fill(1.75) })])).toThrow(/declared int/);
    expect(uploads(rec, 'uniform1fv')).toHaveLength(0);
    expect(uploads(rec, 'uniform1iv')).toHaveLength(0);
  });

  it('uploads a Float64Array to an array as float32, a kit matrix array included', () => {
    const h = registerProgram('arr-f64', { glsl: { frag: frag('uniform vec2 u_pts[4];\nuniform mat3 u_ms[2];') } });
    r.registerProgram(h);
    const pts = new Float64Array(8).map((_, i) => i + 0.5);
    const ms = new Float64Array(18).map((_, i) => i);
    mark();
    r.render([shader(h, { u_pts: pts, u_ms: ms })]);

    const vec2 = uploads(rec, 'uniform2fv');
    expect(vec2).toHaveLength(1);
    expect(vec2[0].args[0]).toBe(locationOf(rec, 'u_pts[0]'));
    expect(Array.from(vec2[0].args[1] as Float32Array)).toEqual(Array.from(pts));
    const mat3 = uploads(rec, 'uniformMatrix3fv').filter((c) => c.args[0] === locationOf(rec, 'u_ms[0]'));
    expect(mat3).toHaveLength(1);
    expect(Array.from(mat3[0].args[2] as Float32Array)).toEqual(Array.from(ms));
  });

  it('asks for the base slot of an array declared in the vertex stage', () => {
    const vert = `#version 300 es
in vec2 a_position;
uniform vec2 u_offsets[4];
void main() { gl_Position = vec4(a_position + u_offsets[0], 0.0, 1.0); }
`;
    mark();
    r.registerProgram(registerProgram('arr-vert', { glsl: { vert: vert, frag: frag('') } }));
    const asked = uploads(rec, 'getUniformLocation').map((c) => c.args[1]);
    expect(asked).toContain('u_offsets[0]');
  });

  it('picks the upload call from the declared element type', () => {
    const h = registerProgram('arr-types', { glsl: { frag: frag(`
      uniform float u_f[4];
      uniform vec2 u_v[3];
      uniform vec4 u_c[2];
      uniform int u_i[4];
      uniform ivec2 u_iv[2];
      uniform uint u_u[2];
      uniform mat2 u_m[2];
      uniform mat4 u_m4[2];
    `) } });
    r.registerProgram(h);
    mark();
    r.render([shader(h, {
      u_f: [1, 2, 3, 4],
      u_v: [1, 2, 3, 4, 5, 6],
      u_c: new Float32Array(8),
      u_i: new Int32Array([1, 2, 3, 4]),
      u_iv: [1, 2, 3, 4],
      u_u: new Uint32Array([1, 2]),
      u_m: new Float32Array(8),
      u_m4: new Float32Array(32),
    })]);

    // The kit's color wrap writes its matrix through uniformMatrix4fv too.
    const one = (fn: string) => {
      const calls = uploads(rec, fn).filter((c) => c.args[0] !== locationOf(rec, 'weasel_colorMatrix'));
      expect(calls, fn).toHaveLength(1);
      return calls[0].args;
    };
    expect(one('uniform1fv')[0]).toBe(locationOf(rec, 'u_f[0]'));
    expect(one('uniform2fv')[0]).toBe(locationOf(rec, 'u_v[0]'));
    expect(one('uniform4fv')[0]).toBe(locationOf(rec, 'u_c[0]'));
    expect(one('uniform1iv')[0]).toBe(locationOf(rec, 'u_i[0]'));
    expect(one('uniform2iv')[0]).toBe(locationOf(rec, 'u_iv[0]'));
    expect(one('uniform1uiv')[0]).toBe(locationOf(rec, 'u_u[0]'));
    const m2 = one('uniformMatrix2fv');
    expect(m2[0]).toBe(locationOf(rec, 'u_m[0]'));
    expect(m2[1]).toBe(false);
    expect(one('uniformMatrix4fv')[0]).toBe(locationOf(rec, 'u_m4[0]'));
  });

  it('rejects a texture handle assigned to a numeric uniform', () => {
    const h = registerProgram('texture-as-float', { glsl: { frag: frag('uniform float u_a;') } });
    r.registerProgram(h);
    expect(() => r.render([shader(h, { u_a: { id: 'test-texture' } })])).toThrow(/declared float.*texture/);
  });

  it('resets a valid vector write after a rejected scalar write in production', () => {
    const h = registerProgram('rejected-uniform', { glsl: { frag: frag('uniform vec2 u_offsets[1];') } });
    r.registerProgram(h);
    vi.stubEnv('NODE_ENV', 'production');
    try {
      mark();
      r.render([shader(h, { 'u_offsets[0]': 2 }), shader(h, { 'u_offsets[0]': [3, 4] }), shader(h, {})]);
      const loc = locationOf(rec, 'u_offsets[0]');
      const writes = uploads(rec, 'uniform2fv').filter((call) => call.args[0] === loc);
      expect(writes.map((call) => Array.from(call.args[1] as ArrayLike<number>))).toEqual([[3, 4], [0, 0]]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('preserves fractional boolean array flags in full and padded uploads', () => {
    const h = registerProgram('arr-bool', { glsl: { frag: frag('uniform bool u_flags[2];') } });
    r.registerProgram(h);
    for (const flags of [[0.5], [0.5, -0.5]]) {
      mark();
      r.render([shader(h, { u_flags: flags })]);
      const loc = locationOf(rec, 'u_flags[0]');
      const write = uploads(rec, 'uniform1fv').find((call) => call.args[0] === loc);
      expect(Array.from(write!.args[1] as ArrayLike<number>)).toEqual([0.5, flags[1] ?? 0]);
    }
  });

  it('zero-fills every slot after a short array upload', () => {
    const h = registerProgram('arr-short', { glsl: { frag: frag('uniform vec3 u_ripples[8];') } });
    r.registerProgram(h);
    mark();
    r.render([shader(h, { u_ripples: [1, 2, 3, 4, 5, 6] })]);
    expect(Array.from(uploads(rec, 'uniform3fv')[0].args[1] as Float32Array))
      .toEqual([1, 2, 3, 4, 5, 6, ...new Float32Array(18)]);
  });

  it('leaves no slot an earlier draw filled, for a lone number or for nothing', () => {
    const h = registerProgram('arr-lone', { glsl: { frag: frag('uniform float u_f[4];') } });
    r.registerProgram(h);
    /** What the array holds after drawing each of `values` in turn. */
    const held = (...values: Record<string, ShaderUniform>[]): number[] => {
      mark();
      for (const v of values) r.render([shader(h, v)]);
      const slots = [NaN, NaN, NaN, NaN];
      for (const c of rec.calls.slice(since)) {
        if (c.args[0] !== locationOf(rec, 'u_f[0]')) continue;
        if (c.name === 'uniform1fv') Array.from(c.args[1] as Float32Array).forEach((x, i) => { slots[i] = x; });
        else if (c.name === 'uniform1f') slots[0] = c.args[1] as number;
      }
      return slots;
    };
    expect(held({ u_f: 5 }, { u_f: [1, 2, 3, 4] }, {})).toEqual([0, 0, 0, 0]);
    expect(held({ u_f: [1, 2, 3, 4] }, { u_f: 5 })).toEqual([5, 0, 0, 0]);
  });

  it('truncates extra elements and rejects partial elements', () => {
    const h = registerProgram('arr-bad', { glsl: { frag: frag('uniform vec3 u_ripples[8];') } });
    r.registerProgram(h);
    mark();
    r.render([shader(h, { u_ripples: new Float32Array(27) })]);
    expect(uploads(rec, 'uniform3fv')[0].args[1]).toHaveLength(24);
    expect(() => r.render([shader(h, { u_ripples: new Float32Array(7) })])).toThrow(/multiple of 3/);
  });

  it('still writes one slot through its own key', () => {
    const h = registerProgram('arr-slot', { glsl: { frag: frag('uniform vec3 u_ripples[8];') } });
    r.registerProgram(h);
    mark();
    r.render([shader(h, { 'u_ripples[2]': [1, 2, 3] })]);
    const calls = uploads(rec, 'uniform3fv');
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0]).toBe(locationOf(rec, 'u_ripples[2]'));
  });
});

describe('integer uniforms that are not arrays', () => {
  it('writes an Int32Array or Uint32Array as the integer vector its length names', () => {
    const h = registerProgram('int-scalars', { glsl: { frag: frag(`
      uniform int u_n;
      uniform ivec2 u_cell;
      uniform uvec4 u_mask;
    `) } });
    r.registerProgram(h);
    mark();
    r.render([shader(h, {
      u_n: new Int32Array([7]),
      u_cell: new Int32Array([3, 4]),
      u_mask: new Uint32Array([1, 2, 3, 4]),
    })]);
    const at = (fn: string, name: string) => uploads(rec, fn).find((c) => c.args[0] === locationOf(rec, name));
    expect(Array.from(at('uniform1iv', 'u_n')!.args[1] as Int32Array)).toEqual([7]);
    expect(Array.from(at('uniform2iv', 'u_cell')!.args[1] as Int32Array)).toEqual([3, 4]);
    expect(Array.from(at('uniform4uiv', 'u_mask')!.args[1] as Uint32Array)).toEqual([1, 2, 3, 4]);
  });

  it('rejects an integer array no vector has the length of', () => {
    const h = registerProgram('int-scalar-bad', { glsl: { frag: frag('uniform ivec2 u_cell;') } });
    r.registerProgram(h);
    expect(() => r.render([shader(h, { u_cell: new Int32Array(5) })])).toThrow(/integer array length 5/);
  });
});

describe('re-registered program source', () => {
  const FRAG_A = frag('uniform float u_a;', 'outColor = vec4(u_a);');
  const FRAG_B = frag('uniform float u_b;', 'outColor = vec4(u_b);');

  function createdPrograms(): unknown[] {
    return uploads(rec, 'createProgram').map((c) => c.result);
  }

  it('recompiles on the next frame, deletes the program it replaces, and draws with the new one', () => {
    const h = registerProgram('hot', { glsl: { frag: FRAG_A } });
    mark();
    r.registerProgram(h);
    const [first] = createdPrograms();
    r.render([shader(h, { u_a: 1 })]);

    registerProgram('hot', { glsl: { frag: FRAG_B } }, { replace: true });
    mark();
    r.render([shader(h, { u_b: 0.5 })]);

    // The uploaded source carries the kit's color wrap (`shaders/kitColor.ts`) after FRAG_B's own lines.
    const body = FRAG_B.slice(FRAG_B.indexOf('void main'));
    expect(uploads(rec, 'shaderSource').some((c) => String(c.args[1]).includes(body.replace('void main', 'void weasel_kitMain')))).toBe(true);
    const [second] = createdPrograms();
    expect(second).toBeDefined();
    expect(uploads(rec, 'deleteProgram').map((c) => c.args[0])).toEqual([first]);
    expect(uploads(rec, 'useProgram').map((c) => c.args[0])).toContain(second);
    const u = uploads(rec, 'uniform1f');
    expect(u.map((c) => c.args[0])).toContain(locationOf(rec, 'u_b'));
  });

  it('stops drawing a warmed program when the replacement has no GLSL source', () => {
    const h = registerProgram('hot-missing-language', { glsl: { frag: FRAG_A }, wgsl: { frag: 'old' } });
    const command = shader(h, { u_a: 1 });
    r.render([command]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      registerProgram(h.id, { wgsl: { frag: 'replacement' } }, { replace: true });
      mark();
      r.render([command]);
      r.render([command]);
      expect(uploads(rec, 'uniform1f')).toHaveLength(0);
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.stringContaining('has no GLSL source'));
    } finally {
      error.mockRestore();
    }
  });

  it('does not recompile when the same source is registered again', () => {
    const h = registerProgram('hot-same', { glsl: { frag: FRAG_A } });
    r.registerProgram(h);
    r.render([shader(h, { u_a: 1 })]);
    registerProgram('hot-same', { glsl: { frag: FRAG_A } });
    mark();
    r.render([shader(h, { u_a: 1 })]);
    expect(uploads(rec, 'compileShader')).toHaveLength(0);
  });

  it('keeps drawing with the old program when the new source fails, and reports it once', () => {
    let failing = false;
    const gl = new Proxy(rec.gl, {
      get(target, prop) {
        if (prop === 'getShaderParameter' && failing) return () => false;
        return (target as unknown as Record<string | symbol, unknown>)[prop];
      },
    });
    const renderer = new WeaselRenderer({ gl, width: 10, height: 10, dpr: 1 });
    const h = registerProgram('hot-broken', { glsl: { frag: FRAG_A } });
    mark();
    renderer.registerProgram(h);
    const [first] = createdPrograms();

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    failing = true;
    registerProgram('hot-broken', { glsl: { frag: FRAG_B } }, { replace: true });
    mark();
    renderer.render([shader(h, { u_a: 1 })]);
    renderer.render([shader(h, { u_a: 1 })]);
    failing = false;

    expect(error).toHaveBeenCalledTimes(1);
    expect(uploads(rec, 'deleteProgram').map((c) => c.args[0])).not.toContain(first);
    expect(uploads(rec, 'useProgram').map((c) => c.args[0])).toContain(first);
    error.mockRestore();
  });
});

describe('a shader command whose program this renderer has not compiled', () => {
  it('compiles it on first draw, from the module-level source', () => {
    const h = registerProgram('lazy-shader', { glsl: { frag: frag('') } });
    mark();
    r.render([shader(h, {})]);
    expect(uploads(rec, 'linkProgram')).toHaveLength(1);
    expect(uploads(rec, 'drawElements')).toHaveLength(1);
    mark();
    r.render([shader(h, {})]);
    expect(uploads(rec, 'linkProgram')).toHaveLength(0);
  });

  it('draws nothing and says so once when the id was never registered', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const never = { id: 'never-registered-shader' };
    mark();
    r.render([shader(never, {})]);
    r.render([shader(never, {})]);
    expect(uploads(rec, 'drawElements')).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
