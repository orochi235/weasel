/**
 * A paint kind draws with the programs its own registration declares, whatever another kind, an override, or
 * `registerProgram` holds under the same id, on both backends.
 */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { DrawCommand } from '../DrawCommand';
import { _resetPaintDrawKindsForTests, registerPaintDrawKind } from '../paintKinds';
import { _resetProgramRegistryForTests, programSourceRegistry, registerProgram, type ProgramSource } from '../shaders/registerProgram';
import { VERT_SRC } from '../shaders/pathFill';
import { createGLRecorder } from '../testing/glRecorder';
import { fakeGpuDevice } from '../testing/fakeGpuDevice';
import { WeaselRenderer } from '../WeaselRenderer';

/** A program whose compiled source names `mark`. */
const marked = (mark: string): ProgramSource => ({
  glsl: {
    vert: VERT_SRC,
    frag: `#version 300 es\nprecision highp float;\nout vec4 outColor;\nvoid main() { float mark_${mark} = 1.0; outColor = vec4(mark_${mark}); }\n`,
  },
  wgsl: { frag: `fn fragment(in: PaintVaryings) -> vec4f { let mark_${mark} = 1.0; return vec4f(mark_${mark}); }` },
});
const markIn = (code: string): string | undefined => /mark_(\w+)/.exec(code)?.[1];

interface Stage {
  readonly r: WeaselRenderer;
  /** The marks of the programs drawn with since the last ask, in draw order. */
  drawn(): string[];
}

function webgl(): Stage {
  const rec = createGLRecorder();
  const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
  const shaders = new Map<unknown, string>();
  const programs = new Map<unknown, string>();
  let current: string | undefined;
  return {
    r,
    drawn() {
      const marks: string[] = [];
      for (const { name, args } of rec.calls.splice(0)) {
        const mark = name === 'shaderSource' ? markIn(String(args[1])) : undefined;
        if (mark) shaders.set(args[0], mark);
        if (name === 'attachShader' && shaders.has(args[1])) programs.set(args[0], shaders.get(args[1])!);
        if (name === 'useProgram') current = programs.get(args[0]);
        if (name === 'drawElements' && current) marks.push(current);
      }
      return marks;
    },
  };
}

function webgpu(): Stage {
  const fake = fakeGpuDevice();
  const modules = new Map<unknown, string | undefined>();
  const pipelines = new Map<unknown, string | undefined>();
  const { createShaderModule, createRenderPipeline } = fake.device;
  fake.device.createShaderModule = (desc) => {
    const made = createShaderModule.call(fake.device, desc);
    modules.set(made, markIn(desc.code));
    return made;
  };
  fake.device.createRenderPipeline = (desc) => {
    const made = createRenderPipeline.call(fake.device, desc);
    pipelines.set(made, modules.get(desc.fragment?.module));
    return made;
  };
  const canvas = { width: 100, height: 100 };
  const r = new WeaselRenderer({
    gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
    width: 100, height: 100, dpr: 1,
  });
  return {
    r,
    drawn() {
      const marks: string[] = [];
      let current: string | undefined;
      for (const [method, arg] of fake.passCalls.splice(0)) {
        if (method === 'setPipeline') current = pipelines.get(arg);
        if (method === 'drawIndexed' && current) marks.push(current);
      }
      return marks;
    },
  };
}

const rect = (kind: string): DrawCommand => ({
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind } },
} as unknown as DrawCommand);

const declaring = (id: string, mark: string, program = 'p') => registerPaintDrawKind({
  id, programs: { [program]: marked(mark) }, bind: () => ({ program }),
});
/** A kind drawing with whatever `registerProgram` holds under `p`. */
const listing = (id: string) => registerPaintDrawKind({ id, registeredPrograms: ['p'], bind: () => ({ program: 'p' }) });

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => {
  _resetPaintDrawKindsForTests();
  _resetProgramRegistryForTests();
  vi.restoreAllMocks();
});

describe.each([['WebGL', webgl], ['WebGPU', webgpu]] as const)('a paint kind\'s programs on %s', (_backend, make) => {
  /** What `kinds` draw with, once a replacement the GPU has to accept has been. */
  const stage = () => {
    const made = make();
    onTestFinished(() => made.r.dispose());
    return {
      ...made,
      async draws(...kinds: string[]): Promise<string[]> {
        for (let i = 0; i < 4; i++) {
          made.r.render(kinds.map(rect));
          await settled();
        }
        made.drawn();
        made.r.render(kinds.map(rect));
        return made.drawn();
      },
    };
  };

  it('are its own again when an override is disposed after the app registers the override\'s source itself', async () => {
    const { draws } = stage();
    declaring('k', 'A');
    const off = declaring('k', 'B');
    listing('app');
    registerProgram('p', marked('B'));
    expect(await draws('k', 'app')).toEqual(['B', 'B']);
    off();
    expect(await draws('k', 'app')).toEqual(['A', 'B']);
  });

  const holders = ['under', 'over', 'other', 'app'] as const;
  type Holder = typeof holders[number];
  const orders = (left: readonly Holder[]): Holder[][] => (left.length === 0
    ? [[]]
    : left.flatMap((h) => orders(left.filter((o) => o !== h)).map((rest) => [h, ...rest])));

  it.each(orders(holders).map((order) => [order.join(', '), order] as const))(
    'stay apart from every other holder of the id, disposed in the order %s', async (_name, order) => {
      const { draws } = stage();
      listing('app');
      const held = new Map<Holder, () => void>([
        ['under', declaring('k', 'under')],
        ['over', declaring('k', 'over')],
        ['other', declaring('other', 'other')],
        ['app', programSourceRegistry.register('p', marked('app'))],
      ]);
      const expected = () => [
        held.has('over') ? 'over' : held.has('under') ? 'under' : undefined,
        held.has('other') ? 'other' : undefined,
        held.has('app') ? 'app' : undefined,
      ].filter((mark) => mark !== undefined);
      expect(await draws('k', 'other', 'app')).toEqual(['over', 'other', 'app']);
      for (const holder of order) {
        held.get(holder)!();
        held.delete(holder);
        expect(await draws('k', 'other', 'app')).toEqual(expected());
      }
    });

  it('follow a kind replaced while the renderer draws it, and leave another kind\'s program compiled', async () => {
    const { r, draws } = stage();
    const off = declaring('k', 'A');
    declaring('other', 'other');
    expect(await draws('k', 'other')).toEqual(['A', 'other']);
    const deleted = vi.spyOn(r._gpu(), 'deleteProgram');
    off();
    declaring('k', 'B');
    expect(await draws('k', 'other')).toEqual(['B', 'other']);
    expect(deleted).toHaveBeenCalledTimes(1);
  });

  it('are what an id frame draws: the last render\'s where it asks for those, else the live kind\'s', async () => {
    const { r, draws, drawn } = stage();
    declaring('k', 'A');
    declaring('other', 'other');
    await draws('k', 'other');
    declaring('k', 'B');
    const frame: DrawCommand[] = [{ kind: 'group', pickId: 1, children: [rect('k'), rect('other')] }];
    await r.renderIdsAsync(frame, undefined, { drawnPrograms: true });
    expect(drawn()).toEqual(['A', 'other']);
    for (let i = 0; i < 4; i++) { await r.renderIdsAsync(frame); await settled(); }
    drawn();
    await r.renderIdsAsync(frame);
    expect(drawn()).toEqual(['B', 'other']);
  });

  it('compile ahead of the draw through registerPaintKindPrograms, the listed ones with the kind\'s own', async () => {
    const { r, draws, drawn } = stage();
    declaring('other', 'other');
    registerPaintDrawKind({ id: 'k', programs: { p: marked('A') }, registeredPrograms: ['q'], bind: () => ({ program: 'p' }) });
    registerProgram('q', marked('Q'));
    const made = vi.spyOn(r._gpu(), 'createProgram');
    await r.registerPaintKindPrograms('k');
    expect(made).toHaveBeenCalledTimes(2);
    drawn();
    expect(await draws('k')).toEqual(['A']);
    expect(made).toHaveBeenCalledTimes(2);
    await expect(r.registerPaintKindPrograms('absent')).rejects.toThrow('"absent" is not registered');
  });
});

describe('a paint kind\'s program that cannot be drawn', () => {
  it('is reported under its own id and its kind, and leaves another kind\'s of that id drawing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { r, drawn } = webgl();
    onTestFinished(() => r.dispose());
    registerPaintDrawKind({ id: 'k', programs: { p: { wgsl: marked('A').wgsl! } }, bind: () => ({ program: 'p' }) });
    declaring('other', 'other');
    const unavailable = vi.fn();
    r.render([rect('k'), rect('other')], undefined, { onProgramUnavailable: unavailable });
    expect(drawn()).toEqual(['other']);
    expect(unavailable.mock.calls).toEqual([['p', 'k']]);
    expect(error.mock.calls.map(([said]) => String(said))).toEqual([expect.stringContaining('"p" of paint kind "k" has no GLSL source')]);
  });
});
