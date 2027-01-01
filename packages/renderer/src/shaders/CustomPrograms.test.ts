import { mat3 } from '@weasel-js/geom';
import { contentBox } from '../retain/contentBounds';
import { retainStampFor } from '../retain/retainStamp';
import { holdsRawFragShader } from '../paintedBounds';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { GpuDevice } from '../gpu/types';
import type { ShaderProgram } from './ShaderProgram';
import { CustomPrograms } from './CustomPrograms';
import { _resetPaintDrawKindsForTests, registerPaintDrawKind } from '../paintKinds';
import { kindProgram } from './kindPrograms';
import { programSourceRegistry, registerProgram, _resetProgramRegistryForTests } from './registerProgram';

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(1.0); }
`;

/** A device whose compiles fail while `lost` holds, as a lost context's do. */
function device() {
  const state = { lost: false, made: [] as object[] };
  const gpu = {
    language: 'glsl',
    createProgram: () => {
      if (state.lost) throw new Error('compile failed: context lost');
      const program = { lookupUniforms() {}, lookupUniformArrays() {}, lookupAttributes() {}, ready: () => true, settle() {} };
      state.made.push(program);
      return program as unknown as ShaderProgram;
    },
    deleteProgram: () => {},
  } as unknown as GpuDevice;
  return { gpu, state };
}

describe('CustomPrograms on a restored context', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  // A frame drawn after the context was lost but before its event arrived
  // fails every compile: that says nothing about the source.
  it('compiles a program again that failed while the context was being lost', () => {
    const { gpu, state } = device();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    state.lost = true;
    expect(programs.ensure('fx')).toBeNull();
    state.lost = false;
    programs.restore();
    expect(programs.ensure('fx')).toBe(state.made[0]);
  });

  it('hands out no program from the lost context when its recompile fails', () => {
    const { gpu, state } = device();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    const dead = programs.ensure('fx');
    expect(dead).not.toBeNull();
    state.lost = true;
    programs.restore();
    expect(programs.ensure('fx')).toBeNull();
    expect(programs.registry.has('fx')).toBe(false);
  });
});

describe('programs of several paint kinds under one id', () => {
  const kind = (id: string, frag: string) => registerPaintDrawKind({ id, programs: { p: { glsl: { vert: "void main() {}", frag } } }, bind: () => null });
  beforeEach(() => { _resetPaintDrawKindsForTests(); _resetProgramRegistryForTests(); });

  it('compile apart, and each from its own source again on a restored context', () => {
    const compiled: string[] = [];
    const { gpu } = device();
    const create = gpu.createProgram;
    gpu.createProgram = (source, options) => {
      compiled.push((source as { glsl: { frag: string } }).glsl.frag);
      return create.call(gpu, source, options);
    };
    const programs = new CustomPrograms(gpu);
    kind('k', FRAG);
    kind('other', OTHER);
    registerProgram('p', { glsl: { frag: FRAG } });
    const keys = [kindProgram('k', 'p'), kindProgram('other', 'p'), 'p'] as const;
    expect(new Set(keys.map((key) => programs.ensure(key))).size).toBe(3);
    expect(compiled).toEqual([FRAG, OTHER, FRAG]);
    compiled.length = 0;
    programs.restore();
    expect(compiled).toEqual([FRAG, OTHER, FRAG]);
  });

  it('drop only the disposed kind\'s', () => {
    const programs = new CustomPrograms(device().gpu);
    const off = kind('k', FRAG);
    kind('other', OTHER);
    programs.ensure(kindProgram('k', 'p'));
    const kept = programs.ensure(kindProgram('other', 'p'));
    off();
    programs.refresh();
    expect([...programs.registry]).toEqual([[kindProgram('other', 'p'), kept]]);
  });
});

describe('CustomPrograms.ensure', () => {
  beforeEach(() => _resetProgramRegistryForTests());

  it('warns once for a program id nothing registered', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const programs = new CustomPrograms(device().gpu);
    expect(programs.ensure('never-registered')).toBeNull();
    expect(programs.ensure('never-registered')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"never-registered"');
    warn.mockRestore();
  });
});

const OTHER = FRAG.replace('vec4(1.0)', 'vec4(0.5)');

/** A device counting compiles and deletes, whose compiles fail for a source
 *  holding `BROKEN` and, while `lost` holds, for every source. */
function countingDevice() {
  const state = { lost: false, made: [] as object[], deleted: [] as object[] };
  const gpu = {
    language: 'glsl',
    createProgram: (src: { glsl: { frag: string } }) => {
      if (state.lost || src.glsl.frag.includes('BROKEN')) throw new Error('compile failed');
      const program = { lookupUniforms() {}, lookupUniformArrays() {}, lookupAttributes() {}, ready: () => true, settle() {} };
      state.made.push(program);
      return program as unknown as ShaderProgram;
    },
    deleteProgram: (p: object) => { state.deleted.push(p); },
  } as unknown as GpuDevice;
  return { gpu, state };
}

describe('CustomPrograms re-registration', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('retries a failed source after release and registration', () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu);
    const source = { glsl: { frag: FRAG } };
    const release = programSourceRegistry.register('fx', source);
    state.lost = true;
    expect(programs.ensure('fx')).toBeNull();
    release();
    programs.refresh();
    programSourceRegistry.register('fx', source);
    state.lost = false;
    expect(programs.ensure('fx')).not.toBeNull();
  });

  it('invalidates retained output when a skipped program becomes drawable', () => {
    const { gpu } = countingDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: 'BROKEN' } });
    expect(programs.ensure('fx')).toBeNull();
    const epoch = programs.epoch;
    registerProgram('fx', { glsl: { frag: FRAG } }, { replace: true });
    programs.register('fx');
    expect(programs.epoch).toBeGreaterThan(epoch);
  });

  it('leaves retained output alone when a program nothing was skipped for first compiles', () => {
    const programs = new CustomPrograms(countingDevice().gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    const epoch = programs.epoch;
    expect(programs.ensure('fx')).not.toBeNull();
    expect(programs.epoch).toBe(epoch);
  });

  it('leaves a retained surface stale once a program it skipped has a new source to compile', () => {
    const programs = new CustomPrograms(countingDevice().gpu);
    registerProgram('fx', { glsl: { frag: 'BROKEN' } });
    expect(programs.ensure('fx')).toBeNull();
    programs.refresh();
    const stamp = retainStampFor([programs.epoch]);
    expect(retainStampFor([programs.epoch])).toEqual(stamp);
    registerProgram('fx', { glsl: { frag: FRAG } }, { replace: true });
    programs.refresh();
    expect(retainStampFor([programs.epoch])).not.toEqual(stamp);
    expect(programs.ensure('fx')).not.toBeNull();
  });

  it('leaves a retained surface stale once a failed source compiles on an explicit retry', () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    state.lost = true;
    expect(programs.ensure('fx')).toBeNull();
    state.lost = false;
    const stamp = retainStampFor([programs.epoch]);
    programs.register('fx');
    expect(retainStampFor([programs.epoch])).not.toEqual(stamp);
  });

  it('compiles nothing again for a program already built from its registered source', () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    programs.register('fx');
    const epoch = programs.epoch;
    programs.register('fx');
    expect(state.made).toHaveLength(1);
    expect(state.deleted).toHaveLength(0);
    expect(programs.epoch).toBe(epoch);
  });

  it('still throws from register for a re-registered source that failed to recompile', () => {
    const { gpu } = countingDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: FRAG } });
    programs.register('fx');
    registerProgram('fx', { glsl: { frag: `${FRAG}// BROKEN\n` } }, { replace: true });
    programs.refresh();
    expect(() => programs.register('fx')).toThrow();
  });

  it('drops and deletes a compiled program once its source is released', () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu);
    const release = programSourceRegistry.register('fx', { glsl: { frag: FRAG } });
    const compiled = programs.ensure('fx');
    expect(compiled).not.toBeNull();
    const epoch = programs.epoch;
    release();
    programs.refresh();
    expect(programs.registry.has('fx')).toBe(false);
    expect(state.deleted).toContain(compiled);
    expect(programs.epoch).toBeGreaterThan(epoch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(programs.ensure('fx')).toBeNull();
  });

  it('uses the drawn source for bounds and raw fragment reads after a failed replacement', () => {
    const { gpu } = countingDevice();
    const programs = new CustomPrograms(gpu);
    const program = registerProgram('fx', {
      glsl: { vert: 'void main() {}', frag: FRAG.replace('1.0', 'gl_FragCoord.x') },
    });
    expect(programs.ensure('fx')).not.toBeNull();
    registerProgram('fx', { glsl: { frag: `${FRAG}// BROKEN\n` } }, { replace: true });
    programs.refresh();
    const commands = [{
      kind: 'shader' as const, program, uniforms: {}, bounds: { x: 10, y: 20, width: 30, height: 40 },
    }];
    expect(contentBox(commands, mat3.identity(), [], 1, programs.drawnSource).x0).toBe(-Infinity);
    expect(holdsRawFragShader(commands, programs.drawnSource, programs.epoch)).toBe(true);
    registerProgram('fx', { glsl: { frag: FRAG } }, { replace: true });
    programs.refresh();
    expect(contentBox(commands, mat3.identity(), [], 1, programs.drawnSource).x0).toBe(9);
    expect(holdsRawFragShader(commands, programs.drawnSource, programs.epoch)).toBe(false);
  });

  it('waits for restoration even when the requested source was already compiled', async () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu, () => state.lost);
    registerProgram('existing', { glsl: { frag: OTHER } });
    registerProgram('first', { glsl: { frag: FRAG } });
    programs.register('existing');
    state.lost = true;
    const done = vi.fn();
    programs.register('existing');
    const existing = programs.settled('existing').then(done);
    programs.contextLost();
    programs.register('first');
    const first = programs.settled('first').then(done);
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    expect(state.made).toHaveLength(1);
    state.lost = false;
    programs.restore();
    await Promise.all([existing, first]);
    expect(state.made).toHaveLength(3);
  });

  it('retains the last working source when a loss-time replacement fails on restoration', async () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu, () => state.lost);
    registerProgram('fx', { glsl: { frag: OTHER } });
    programs.register('fx');
    state.lost = true;
    programs.contextLost();
    registerProgram('fx', { glsl: { frag: 'BROKEN' } }, { replace: true });
    programs.register('fx');
    const failure = expect(programs.settled('fx')).rejects.toThrow('compile failed');
    state.lost = false;
    programs.restore();
    await failure;
    expect(programs.registry.get('fx')).toBe(state.made[1]);
    expect(programs.drawnSource('fx')).toEqual({ glsl: { frag: OTHER } });
  });

  it('keeps drawing the previous source across a context restore when the re-registered one fails', () => {
    const { gpu, state } = countingDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', { glsl: { frag: OTHER } });
    expect(programs.ensure('fx')).not.toBeNull();
    registerProgram('fx', { glsl: { frag: `${FRAG}// BROKEN\n` } }, { replace: true });
    programs.refresh();
    expect(programs.ensure('fx')).toBe(state.made[0]);
    programs.restore();
    expect(programs.ensure('fx')).toBe(state.made[1]);
  });
});

/** A WebGPU-like device: each program answers for its compile only once `answer` is called on it. */
function wgslDevice() {
  const made: { ready: boolean; failure: Error | null; deleted: boolean }[] = [];
  const gpu = {
    language: 'wgsl',
    createProgram: () => {
      const state = { ready: false, failure: null as Error | null, deleted: false };
      made.push(state);
      return {
        state, lookupUniforms() {}, lookupUniformArrays() {}, lookupAttributes() {},
        ready: () => state.ready,
        settle: () => { if (state.failure) throw state.failure; },
      } as unknown as ShaderProgram;
    },
    deleteProgram: (p: { state: { deleted: boolean } }) => { p.state.deleted = true; },
  } as unknown as GpuDevice;
  return { gpu, made };
}

describe('CustomPrograms re-registered with WGSL the GPU answers for later', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  const source = (color: string) => ({ wgsl: { frag: `fn fragment(in: Varyings) -> vec4f { return ${color}; }` } });

  it('keeps drawing the working program until the replacement compiles, and keeps it when it fails', () => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', source('vec4f(1.0)'));
    const working = programs.ensure('fx');
    made[0].ready = true;
    registerProgram('fx', source('undeclared'), { replace: true });
    programs.refresh();
    expect(programs.ensure('fx')).toBe(working);
    made[1].ready = true;
    made[1].failure = new Error('unresolved identifier');
    programs.refresh();
    expect(programs.ensure('fx')).toBe(working);
    expect(made[1].deleted).toBe(true);
    expect(made[0].deleted).toBe(false);
  });

  it('reports compilation readiness without settling a replacement', () => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', source('vec4f(1.0)'));
    const working = programs.ensure('fx');
    expect(programs.programsReady()).toBe(false);
    made[0].ready = true;
    expect(programs.programsReady()).toBe(true);
    registerProgram('fx', source('undeclared'), { replace: true });
    programs.register('fx');
    expect(programs.programsReady()).toBe(false);
    made[1].ready = true;
    made[1].failure = new Error('unresolved identifier');
    expect(programs.programsReady()).toBe(true);
    expect(programs.ensure('fx')).toBe(working);
    expect(made[1].deleted).toBe(false);
  });

  it('swaps the replacement in once it compiles', () => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', source('vec4f(1.0)'));
    programs.ensure('fx');
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    programs.refresh();
    const epoch = programs.epoch;
    made[1].ready = true;
    programs.refresh();
    expect(made[0].deleted).toBe(true);
    expect(programs.epoch).toBe(epoch + 1);
    expect(made).toHaveLength(2);
  });

  it('keeps drawing the first source, compiling nothing, once it is registered again over a replacement that had compiled', () => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', source('vec4f(1.0)'));
    const working = programs.ensure('fx');
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    programs.refresh();
    const epoch = programs.epoch;
    made[1].ready = true;
    registerProgram('fx', source('vec4f(1.0)'), { replace: true });
    programs.refresh();
    expect(programs.ensure('fx')).toBe(working);
    expect(made.map((p) => p.deleted)).toEqual([false, true]);
    expect(programs.epoch).toBe(epoch);
  });

  it.each([null, new Error('unresolved identifier')])('drops a finished replacement (%s) for a newer one, reporting nothing', (failure) => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    registerProgram('fx', source('vec4f(1.0)'));
    const working = programs.ensure('fx');
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    programs.refresh();
    made[1].ready = true;
    made[1].failure = failure;
    registerProgram('fx', source('vec4f(0.25)'), { replace: true });
    vi.mocked(console.error).mockClear();
    programs.refresh();
    expect(programs.ensure('fx')).toBe(working);
    expect(made.map((p) => p.deleted)).toEqual([false, true, false]);
    expect(console.error).not.toHaveBeenCalled();
    made[2].ready = true;
    programs.refresh();
    expect(made.map((p) => p.deleted)).toEqual([true, true, false]);
  });

  it('bounds a shader by the source it draws until its replacement takes over', () => {
    const { gpu, made } = wgslDevice();
    const programs = new CustomPrograms(gpu);
    const placed = { wgsl: { ...source('vec4f(1.0)').wgsl, vert: 'fn vertex(v: KitVertex) -> Varyings { return place(v); }' } };
    const program = registerProgram('fx', placed);
    const bounds = () => contentBox([{
      kind: 'shader', program, uniforms: {}, bounds: { x: 10, y: 20, width: 30, height: 40 },
    }], mat3.identity(), [], 1, programs.drawnSource).x0;
    programs.ensure('fx');
    registerProgram('fx', source('vec4f(1.0)'), { replace: true });
    programs.refresh();
    expect(bounds()).toBe(-Infinity);
    made[1].ready = true;
    programs.refresh();
    expect(bounds()).toBe(9);
    registerProgram('fx', placed, { replace: true });
    programs.refresh();
    expect(bounds()).toBe(9);
    made[2].ready = true;
    programs.refresh();
    expect(bounds()).toBe(-Infinity);
  });
});
