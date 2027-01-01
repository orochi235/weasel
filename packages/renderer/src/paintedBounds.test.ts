import { afterEach, describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand, ShaderDrawCommand } from './DrawCommand';
import type { Effect } from './effects/types';
import { _resetProgramRegistryForTests, registerProgram, type ProgramSource } from './shaders/registerProgram';
import { commandBox, commandsBox } from './paintedBounds';

const ANYWHERE = { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity };
const GLSL_FRAG = 'out vec4 o; void main() { o = vec4(1.0); }';
const WGSL_FRAG = 'fn fragment(in: Varyings) -> vec4f { return vec4f(1.0); }';

afterEach(() => _resetProgramRegistryForTests());

const box = (cmd: DrawCommand) => commandBox(cmd, mat3.identity(), 1);

function shader(id: string, source: ProgramSource): ShaderDrawCommand {
  return { kind: 'shader', program: registerProgram(id, source), uniforms: {}, bounds: { x: 10, y: 20, width: 30, height: 40 } };
}

describe('commandBox', () => {
  it('bounds an empty group running an effect of unknown reach by nothing', () => {
    const group: DrawCommand = { kind: 'group', children: [], effects: [{} as Effect] };
    expect(box(group)).toEqual(ANYWHERE);
  });

  it('bounds a shader with the kit vertex stage in both languages by its bounds', () => {
    expect(box(shader('both', { glsl: { frag: GLSL_FRAG }, wgsl: { frag: WGSL_FRAG } })))
      .toEqual({ minX: 10, minY: 20, maxX: 40, maxY: 60 });
  });

  it('bounds a shader by nothing when its WGSL has a vertex stage of its own, whatever its GLSL', () => {
    const vert = 'fn vertex(v: KitVertex) -> Varyings { return kitVertex(v); }';
    expect(box(shader('wgsl-vert', { glsl: { frag: GLSL_FRAG }, wgsl: { vert, frag: WGSL_FRAG } }))).toEqual(ANYWHERE);
  });

  it('bounds a WGSL-only shader with the kit vertex stage by its bounds', () => {
    expect(box(shader('wgsl-only', { wgsl: { frag: WGSL_FRAG } }))).toEqual({ minX: 10, minY: 20, maxX: 40, maxY: 60 });
  });

  it('bounds a WGSL shader reading its fragment position without the frag origin by nothing', () => {
    const frag = 'fn fragment(in: Varyings) -> vec4f { return vec4f(in.position.x); }';
    expect(box(shader('wgsl-pos', { wgsl: { frag } }))).toEqual(ANYWHERE);
    const anchored = 'fn fragment(in: Varyings) -> vec4f { return vec4f(in.position.x - kit.fragOrigin.x); }';
    expect(box(shader('wgsl-origin', { wgsl: { frag: anchored } }))).toEqual({ minX: 10, minY: 20, maxX: 40, maxY: 60 });
  });
});

it('excludes paths and strokes that paint nothing from painted bounds', () => {
  const path = { kind: 'rect', x: 0, y: 0, width: 5, height: 5 } as const;
  const empty = { kind: 'path', path, stroke: { width: 100 } } as const;
  const filled = { ...empty, fill: { paint: { kind: 'solid', color: [0, 0, 0, 1] } } } as DrawCommand;
  expect(commandsBox([empty])).toBeNull();
  expect(commandsBox([filled, { ...empty, path: { ...path, x: 100 } }]))
    .toEqual({ x: 0, y: 0, width: 5, height: 5 });
});
