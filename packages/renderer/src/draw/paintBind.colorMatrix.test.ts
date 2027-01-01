import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKind } from '../paintKinds';
import { VERT_SRC, FRAG_SRC } from '../shaders/pathFill';
import { OWN_DRAW_WGSL } from '../gpu/webgpu/wgsl/ownDrawPaint';
import { meshDrawKind, seedMeshPatch } from '../meshPaint/meshPaint';

/** Red lifted by a quarter: a bias nothing else in the frame uploads. */
const LIFT = [1, 0, 0, 0, 0.25, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

const UNMAPPED_FRAG = `#version 300 es
precision mediump float;
out vec4 fragColor;
void main() { fragColor = vec4(1.0); }
`;

function kind(id: string, frag: string, program = id): () => void {
  return registerPaintDrawKind({
    id,
    programs: { [program]: { glsl: { vert: VERT_SRC, frag }, wgsl: { frag: OWN_DRAW_WGSL } } },
    bind: () => ({ program }),
  });
}

/** What the link reports for a program that reads the group's color matrix. */
const MAPPED_UNIFORMS = [
  { name: 'u_colorMatrix', type: 0x8B5C, size: 1 },
  { name: 'u_colorBias', type: 0x8B52, size: 1 },
];

/** `gl`, locating only the uniforms the link reports, as a real context does. */
function locatingOnly(gl: WebGL2RenderingContext, activeUniforms: readonly WebGLActiveInfo[]): WebGL2RenderingContext {
  return new Proxy(gl, {
    get(target, key) {
      if (key !== 'getUniformLocation') return Reflect.get(target, key);
      return (program: WebGLProgram, name: string) =>
        activeUniforms.some((u) => u.name === name) ? target.getUniformLocation(program, name) : null;
    },
  });
}

function renderUnderLift(id: string, activeUniforms: readonly WebGLActiveInfo[], paint: object = { kind: id }) {
  const rec = createGLRecorder({ activeUniforms });
  const r = new WeaselRenderer({ gl: locatingOnly(rec.gl, activeUniforms), width: 100, height: 100, dpr: 1 });
  rec.reset();
  const rect = {
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint },
  } as unknown as DrawCommand;
  r.render([{ kind: 'group', colorMatrix: LIFT, children: [rect] } as DrawCommand]);
  return rec.calls;
}

describe('a registered paint kind under a group color matrix', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gets the matrix where its program declares u_colorMatrix', () => {
    const drop = kind('test/mapped-kind', FRAG_SRC);
    const calls = renderUnderLift('test/mapped-kind', MAPPED_UNIFORMS);
    drop();
    const bias = calls.filter((c) => c.name === 'uniform4f').map((c) => c.args.slice(1));
    expect(bias).toContainEqual([0.25, 0, 0, 0]);
  });

  it('reaches the mesh gradient', () => {
    const drop = registerPaintDrawKind(meshDrawKind);
    const calls = renderUnderLift(meshDrawKind.id, MAPPED_UNIFORMS, seedMeshPatch('#ff0000ff'));
    drop();
    const bias = calls.filter((c) => c.name === 'uniform4f').map((c) => c.args.slice(1));
    expect(bias).toContainEqual([0.25, 0, 0, 0]);
  });

  it('warns once where its program declares none', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const drop = kind('test/unmapped-kind', UNMAPPED_FRAG);
    renderUnderLift('test/unmapped-kind', []);
    renderUnderLift('test/unmapped-kind', []);
    drop();
    const about = warn.mock.calls.filter((c) => String(c[0]).includes('u_colorMatrix'));
    expect(about).toHaveLength(1);
    expect(about[0]![0]).toContain('"test/unmapped-kind"');
  });
  it('warns for each kind whose program declares none, where they share a program id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const id of ['test/unmapped-one', 'test/unmapped-two']) {
      const drop = kind(id, UNMAPPED_FRAG, 'test/unmapped-shared');
      renderUnderLift(id, []);
      drop();
    }
    const about = warn.mock.calls.map((c) => String(c[0])).filter((said) => said.includes('u_colorMatrix'));
    expect(about).toEqual([expect.stringContaining('"test/unmapped-one"'), expect.stringContaining('"test/unmapped-two"')]);
  });
});
