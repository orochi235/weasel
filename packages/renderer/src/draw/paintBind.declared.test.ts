/**
 * A paint kind's binding names a program the kind declares, in `programs` or `registeredPrograms`: the renderer
 * judges the paint by those before `bind` runs, so a binding naming any other is declined rather than drawn misplaced.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKind } from '../paintKinds';
import { _resetProgramRegistryForTests, registerProgram } from '../shaders/registerProgram';
import { VERT_SRC, FRAG_SRC } from '../shaders/pathFill';
import { OWN_DRAW_WGSL } from '../gpu/webgpu/wgsl/ownDrawPaint';

const SOURCE = { glsl: { vert: VERT_SRC, frag: FRAG_SRC }, wgsl: { frag: OWN_DRAW_WGSL } };

/** Whether a rect painted by `kind` reached a draw call, over `frames` frames. */
function draws(kind: string, frames = 1): boolean {
  const rec = createGLRecorder();
  const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
  rec.reset();
  const rect = {
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind } },
  } as unknown as DrawCommand;
  try {
    for (let i = 0; i < frames; i++) r.render([rect]);
    return rec.calls.some((c) => c.name === 'drawElements');
  } finally {
    r.dispose();
  }
}

describe('a paint kind binding a program registered on its own', () => {
  const dispose: (() => void)[] = [];
  afterEach(() => {
    for (const d of dispose.splice(0)) d();
    _resetProgramRegistryForTests();
    vi.restoreAllMocks();
  });

  it('draws with it where the kind lists it in registeredPrograms', () => {
    registerProgram('test/listed-program', SOURCE);
    dispose.push(registerPaintDrawKind({
      id: 'test/lists-its-program', registeredPrograms: ['test/listed-program'],
      bind: () => ({ program: 'test/listed-program' }),
    }));
    expect(draws('test/lists-its-program')).toBe(true);
  });

  it('declines a listed GLSL program without a vertex stage and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerProgram('test/frag-only', { glsl: { frag: FRAG_SRC } });
    dispose.push(registerPaintDrawKind({
      id: 'test/needs-vertex',
      registeredPrograms: ['test/frag-only'],
      bind: () => ({ program: 'test/frag-only' }),
    }));
    expect(draws('test/needs-vertex', 2)).toBe(false);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('without a vertex stage'))).toHaveLength(1);
  });

  it('declines it where the kind declares it nowhere, and warns once naming the kind and the program', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerProgram('test/unlisted-program', SOURCE);
    dispose.push(registerPaintDrawKind({
      id: 'test/omits-its-program', bind: () => ({ program: 'test/unlisted-program' }),
    }));
    expect(draws('test/omits-its-program', 2)).toBe(false);
    expect(draws('test/omits-its-program')).toBe(false);
    const about = warn.mock.calls.filter((c) => String(c[0]).includes('registeredPrograms'));
    expect(about).toHaveLength(1);
    expect(about[0]![0]).toContain('"test/omits-its-program"');
    expect(about[0]![0]).toContain('"test/unlisted-program"');
  });
});
