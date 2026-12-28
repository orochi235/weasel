/**
 * The line pass's GL state handling, against a fake context that records calls: what it sets, what it puts back,
 * and what it frees when building a program fails. Pixels are pass.browser.test.ts's.
 */
import { identity } from '@weasel-js/geom/3d';
import { describe, expect, it } from 'vitest';
import { LINE_FLOATS } from './pack';
import { createLinePass } from './pass';

type Call = [string, ...unknown[]];

/** A WebGL2 context that answers every constant with a number of its own and records every call. */
function fakeGl(opts: { fails?: (source: string) => boolean } = {}) {
  const calls: Call[] = [];
  const constants = new Map<string, number>();
  const live = new Set<object>();
  const params = new Map<number, unknown>();
  let next = 1;
  const constant = (name: string) => {
    if (!constants.has(name)) constants.set(name, 0x1000 + next++);
    return constants.get(name)!;
  };
  const object = (kind: string, extra: Record<string, unknown> = {}) => {
    const o = { kind, ...extra };
    live.add(o);
    return o;
  };
  const methods: Record<string, (...args: never[]) => unknown> = {
    createShader: (type: number) => object('shader', { type }),
    createProgram: () => object('program'),
    createBuffer: () => object('buffer'),
    createVertexArray: () => object('vao'),
    deleteShader: (s: object) => live.delete(s),
    deleteProgram: (p: object) => live.delete(p),
    deleteBuffer: (b: object) => live.delete(b),
    deleteVertexArray: (v: object) => live.delete(v),
    shaderSource: (s: { source?: string }, source: string) => { s.source = source; },
    getShaderParameter: (s: { source: string }) => !opts.fails?.(s.source),
    getProgramParameter: () => true,
    isContextLost: () => false,
    getShaderInfoLog: () => 'nope',
    getUniformLocation: () => ({}),
    getParameter: (p: number) => params.get(p) ?? null,
    isEnabled: () => false,
  };
  const gl = new Proxy({}, {
    get(_, name: string) {
      if (/^[A-Z0-9_]+$/.test(name)) return constant(name);
      return (...args: never[]) => {
        calls.push([name, ...args]);
        return methods[name]?.(...args);
      };
    },
  }) as unknown as WebGL2RenderingContext;
  return { gl, calls, live, params, constant };
}

const ONE_VERTEX = new Float32Array(LINE_FLOATS);
const IDENTITY = identity();

describe('createLinePass', () => {
  it('draws with additive blending and puts back the blend equation it found', () => {
    const { gl, calls, params, constant } = fakeGl();
    params.set(constant('BLEND_EQUATION_RGB'), constant('FUNC_SUBTRACT'));
    params.set(constant('BLEND_EQUATION_ALPHA'), constant('MAX'));
    createLinePass(gl).draw(ONE_VERTEX, IDENTITY, { width: 10, height: 10 });
    const draw = calls.findIndex(([n]) => n === 'drawArrays');
    const before = calls.slice(0, draw).filter(([n]) => n.startsWith('blendEquation')).at(-1);
    expect(before).toEqual(['blendEquation', constant('FUNC_ADD')]);
    const after = calls.slice(draw).filter(([n]) => n.startsWith('blendEquation')).at(-1);
    expect(after).toEqual(['blendEquationSeparate', constant('FUNC_SUBTRACT'), constant('MAX')]);
  });

  it.each([
    ['vertex', (source: string) => source.includes('a_apex')],
    ['fragment', (source: string) => source.includes('fragColor') && !source.includes('a_apex')],
  ])('frees everything it built when the %s shader fails to compile', (_, fails) => {
    const { gl, live } = fakeGl({ fails });
    expect(() => createLinePass(gl)).toThrow(/failed to compile/);
    expect([...live]).toEqual([]);
  });

  it('frees the log-depth program it was building when its shader fails, on every attempt', () => {
    const { gl, live } = fakeGl({ fails: (source) => source.includes('gl_FragDepth') });
    const pass = createLinePass(gl);
    const built = live.size;
    const logDraw = () => pass.draw(ONE_VERTEX, IDENTITY, { width: 10, height: 10 }, { logDepth: { knee: 1, far: 100 } });
    expect(logDraw).toThrow(/failed to compile/);
    expect(logDraw).toThrow(/failed to compile/);
    expect(live.size).toBe(built);
  });
});
