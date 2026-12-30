import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrawCommand } from '../DrawCommand';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WeaselRenderer } from '../WeaselRenderer';
import { programSourceRegistry, registerProgram, _resetProgramRegistryForTests } from './registerProgram';
import { ShaderCompileError } from './ShaderProgram';

const source = (color: string) => ({ wgsl: { frag: `fn fragment(in: Varyings) -> vec4f { return ${color}; }` } });
const settled = () => new Promise((r) => setTimeout(r, 0));

/** A renderer on a fake device drawing the program `fx`, and the pipeline its last frame drew it with. */
async function drawing() {
  const fake = fakeGpuDevice();
  const canvas = { width: 64, height: 64 };
  const r = new WeaselRenderer({
    gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
    width: 64, height: 64, dpr: 1,
  });
  const program = registerProgram('fx', source('vec4f(1.0)'));
  const commands: DrawCommand[] = [{ kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 8, height: 8 } }];
  const frame = async () => {
    fake.passCalls.length = 0;
    r.render(commands);
    await settled();
    return fake.passCalls.filter(([m]) => m === 'setPipeline').at(-1)?.[1];
  };
  await frame();
  return { fake, r, frame, working: await frame() };
}

describe('a custom program replaced on WebGPU', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => { vi.mocked(console.error).mockRestore(); });

  it('takes over once the GPU has accepted the pipelines its predecessor drew with', async () => {
    const { frame, working } = await drawing();
    expect(working).toBeDefined();
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    for (let i = 0; i < 3; i++) await frame();
    const now = await frame();
    expect(now).toBeDefined();
    expect(now).not.toBe(working);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('stays the program a pick of the drawn frame uses once a replacement has passed its trial, until the next render', async () => {
    const { fake, r, working } = await drawing();
    await r.registerProgramAsync(registerProgram('fx', source('vec4f(0.5)'), { replace: true }));
    const destroyed = vi.spyOn(r._gpu(), 'deleteProgram');
    const frame: DrawCommand[] = [{ kind: 'group', pickId: 1, children: [
      { kind: 'shader', program: { id: 'fx' }, uniforms: {}, bounds: { x: 0, y: 0, width: 8, height: 8 } },
    ] }];
    await r.renderIdsAsync(frame);
    expect(destroyed).not.toHaveBeenCalled();
    const presentedIds = r.renderIdsAsync(frame, undefined, { drawnPrograms: true });
    expect(r.programsReady()).toBe(false);
    await presentedIds;
    expect(destroyed).not.toHaveBeenCalled();
    fake.passCalls.length = 0;
    r.render(frame);
    expect(destroyed).toHaveBeenCalledTimes(1);
    expect(fake.passCalls.filter(([m]) => m === 'setPipeline').map((c) => c[1])).not.toContain(working);
  });

  it.each(['failPipelines', 'failModules'] as const)('keeps its predecessor drawing and reports once, by id, under %s', async (fault) => {
    const { fake, frame, working } = await drawing();
    fake[fault] = true;
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    for (let i = 0; i < 4; i++) expect(await frame()).toBe(working);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.error).mock.calls[0][0]).toContain('"fx"');
  });

  it.each(['out-of-memory', 'internal'] as const)('keeps its predecessor drawing when a pipeline fails with %s', async (filter) => {
    const { fake, frame, working } = await drawing();
    fake.failPipelines = filter;
    registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    for (let i = 0; i < 4; i++) expect(await frame()).toBe(working);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('rejects registerProgramAsync for a replacement whose module compiles but whose pipeline is refused, with no frame drawn', async () => {
    const { fake, r, frame, working } = await drawing();
    fake.failPipelines = true;
    const replacement = registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    await expect(r.registerProgramAsync(replacement)).rejects.toBeInstanceOf(ShaderCompileError);
    expect(await frame()).toBe(working);
  });

  it('resolves registerProgramAsync for a replacement once the GPU accepts it, with no frame drawn', async () => {
    const { r, frame, working } = await drawing();
    const replacement = registerProgram('fx', source('vec4f(0.5)'), { replace: true });
    await expect(r.registerProgramAsync(replacement)).resolves.toBeUndefined();
    const now = await frame();
    expect(now).toBeDefined();
    expect(now).not.toBe(working);
  });

  it('resolves registerProgramAsync for a replacement superseded while it waits', async () => {
    const { r } = await drawing();
    const first = r.registerProgramAsync(registerProgram('fx', source('vec4f(0.5)'), { replace: true }));
    r.registerProgram(registerProgram('fx', source('vec4f(0.25)'), { replace: true }));
    await expect(first).resolves.toBeUndefined();
  });

  it.each([
    ['superseded', (r: WeaselRenderer) => r.registerProgram(registerProgram('fx', source('vec4f(0.25)'), { replace: true }))],
    ['dropped with its renderer', (r: WeaselRenderer) => r.dispose()],
  ])('resolves it for one %s while the GPU has yet to answer for its pipelines', async (_, end) => {
    const { fake, r } = await drawing();
    const asked = vi.spyOn(fake.device, 'popErrorScope').mockImplementation(() => new Promise(() => {}));
    const first = r.registerProgramAsync(registerProgram('fx', source('vec4f(0.5)'), { replace: true }));
    await settled();
    expect(asked).toHaveBeenCalled();
    end(r);
    await expect(first).resolves.toBeUndefined();
  });

  it.each(['released', 'superseded'] as const)('stops waiting for a module-level replacement that is %s', async (end) => {
    const { fake, r } = await drawing();
    const asked = vi.spyOn(fake.device, 'popErrorScope').mockImplementation(() => new Promise(() => {}));
    const release = programSourceRegistry.register('fx', source('vec4f(0.5)'), { replace: true });
    const finished = vi.fn();
    void r.registerProgramAsync({ id: 'fx' }).then(finished);
    await settled();
    expect(asked).toHaveBeenCalled();
    expect(finished).not.toHaveBeenCalled();
    if (end === 'released') release();
    else registerProgram('fx', source('vec4f(0.25)'), { replace: true });
    await settled();
    expect(finished).toHaveBeenCalledTimes(1);
    r.dispose();
  });

  it('reports a source that fails its first compile once', async () => {
    const { fake, frame } = await drawing();
    _resetProgramRegistryForTests();
    await frame();
    fake.failModules = true;
    registerProgram('fx', source('undeclared'));
    vi.mocked(console.error).mockClear();
    for (let i = 0; i < 3; i++) await frame();
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});

describe('registerProgramAsync on WebGPU', () => {
  beforeEach(() => {
    _resetProgramRegistryForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => { vi.mocked(console.error).mockRestore(); });

  const renderer = () => {
    const fake = fakeGpuDevice();
    const canvas = { width: 64, height: 64 };
    const r = new WeaselRenderer({
      gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
      width: 64, height: 64, dpr: 1,
    });
    return { fake, r };
  };

  it('rejects with the ShaderCompileError the GPU reports after the call returns', async () => {
    const { fake, r } = renderer();
    fake.failModules = true;
    const program = registerProgram('fx-async', source('undeclared'));
    expect(() => r.registerProgram(program)).not.toThrow();
    await expect(r.registerProgramAsync(program)).rejects.toBeInstanceOf(ShaderCompileError);
  });

  it('resolves for a program that compiles, and rejects for one never registered', async () => {
    const { r } = renderer();
    await expect(r.registerProgramAsync(registerProgram('fx-ok', source('vec4f(1.0)')))).resolves.toBeUndefined();
    await expect(r.registerProgramAsync({ id: 'fx-missing' } as never)).rejects.toThrow(/not found/);
  });
});

describe('programsReady on WebGPU', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.mocked(console.error).mockRestore(); });

  it.each([['accepts', false], ['refuses', true]])('waits for the pipeline a first draw makes, which the GPU then %s', async (_, refuse) => {
    const fake = fakeGpuDevice();
    const canvas = { width: 64, height: 64 };
    const r = new WeaselRenderer({
      gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
      width: 64, height: 64, dpr: 1,
    });
    await settled();
    expect(r.programsReady()).toBe(true);
    fake.failPipelines = refuse;
    r.render([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 8, height: 8 }, fill: { paint: { kind: 'solid', color: '#f00' } } }]);
    expect(r.programsReady()).toBe(false);
    await settled();
    expect(r.programsReady()).toBe(true);
    r.dispose();
  });
});
