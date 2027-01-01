/**
 * A shader command writes its program's uniforms itself, so a registered paint kind drawing with the same program
 * afterwards must upload its own values again rather than trust what the frame's uniform cache last sent.
 */
import { describe, expect, it } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKind } from '../paintKinds';
import { registerProgram } from '../shaders/registerProgram';
import { registerEffect } from '../effects/types';
import { VERT_SRC, FRAG_SRC } from '../shaders/pathFill';
import { OWN_DRAW_WGSL } from '../gpu/webgpu/wgsl/ownDrawPaint';

type Calls = ReturnType<typeof createGLRecorder>['calls'];

const ID = 'test/shared-program-kind';
/** A model the shader command sends, translated by (7, 9): nothing else in the frame uploads it. */
const SHADER_MODEL = new Float32Array([1, 0, 0, 0, 1, 0, 7, 9, 1]);

const PASS_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_source;
out vec4 outColor;
void main() { outColor = texture(u_source, v_uv); }
`;

const path = {
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind: ID } },
} as unknown as DrawCommand;

const shader = (uniforms: Record<string, unknown>): DrawCommand => ({
  kind: 'shader', program: { id: ID }, uniforms, bounds: { x: 0, y: 0, width: 20, height: 20 },
}) as unknown as DrawCommand;

function render(commands: DrawCommand[]): Calls {
  registerProgram(ID, { glsl: { vert: VERT_SRC, frag: FRAG_SRC }, wgsl: { frag: OWN_DRAW_WGSL } });
  const drop = registerPaintDrawKind({ id: ID, registeredPrograms: [ID], bind: () => ({ program: ID }) });
  const rec = createGLRecorder({ activeUniforms: [
    { name: 'u_model', type: 35675, size: 1 },
    { name: 'u_colorMatrix', type: 0x8B5C, size: 1 },
    { name: 'u_colorBias', type: 35666, size: 1 },
    { name: 'u_proj', type: 35675, size: 1 },
  ] });
  const renderer = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
  rec.reset();
  try {
    renderer.render(commands);
  } finally {
    renderer.dispose();
    drop();
  }
  return rec.calls;
}

/** The location `name` has in the program holding `location`. */
function sibling(calls: Calls, location: unknown, name: string): unknown {
  const program = calls.find((c) => c.name === 'getUniformLocation' && c.result === location)!.args[0];
  return calls.find((c) => c.name === 'getUniformLocation' && c.args[0] === program && c.args[1] === name)!.result;
}

/** Every value uploaded at `location`, in order. */
function uploadsAt(calls: Calls, location: unknown): number[][] {
  return calls.filter((c) => c.name.startsWith('uniform') && c.args[0] === location).map((c) => {
    if (c.name.startsWith('uniformMatrix')) return Array.from(c.args[2] as Float32Array);
    return c.name.endsWith('v') ? Array.from(c.args[1] as ArrayLike<number>) : (c.args.slice(1) as number[]);
  });
}

/** Where the shader command sent `SHADER_MODEL`: the program's `u_model`. */
function shaderModelLocation(calls: Calls): unknown {
  return calls.find((c) => c.name === 'uniformMatrix3fv' && (c.args[2] as Float32Array)[6] === 7)!.args[0];
}

describe('a paint kind drawing after a shader command on its program', () => {
  it('restores its model', () => {
    const calls = render([path, shader({ u_model: SHADER_MODEL }), path]);
    const model = uploadsAt(calls, shaderModelLocation(calls));
    expect(model.at(-1)).toEqual(model[0]);
  });

  it('restores its color bias', () => {
    const calls = render([path, shader({ u_model: SHADER_MODEL, u_colorBias: [0.5, 0.25, 0.125, 1] }), path]);
    const bias = uploadsAt(calls, sibling(calls, shaderModelLocation(calls), 'u_colorBias'));
    expect(bias.at(-1)).toEqual([0, 0, 0, 0]);
  });

  it('restores its projection after one drawn into a smaller window', () => {
    const fx = registerEffect('test/shared-program-pass', { glsl: PASS_FRAG });
    const calls = render([
      path,
      { kind: 'group', effects: [{ program: fx, reach: 0 }], children: [shader({ u_model: SHADER_MODEL })] } as DrawCommand,
      path,
    ]);
    const proj = uploadsAt(calls, sibling(calls, shaderModelLocation(calls), 'u_proj'));
    expect(proj.length).toBeGreaterThan(2);
    expect(proj.at(-1)).toEqual(proj[0]);
  });
});

it('zeros a paint color bias when the same shader program leaves it out', () => {
  const calls = render([
    { kind: 'group', colorMatrix: [
      1, 0, 0, 0, 0.5,
      0, 1, 0, 0, 0,
      0, 0, 1, 0, 0,
      0, 0, 0, 1, 0,
    ], children: [path] } as DrawCommand,
    shader({ u_model: SHADER_MODEL }),
  ]);
  const bias = uploadsAt(calls, sibling(calls, shaderModelLocation(calls), 'u_colorBias'));
  expect(bias).toEqual([[0.5, 0, 0, 0], [0, 0, 0, 0]]);
});
