/**
 * A WebGL shader the kit cannot wrap keeps its own uniforms spelled like the group color ones: group setup writes
 * nothing into them, whatever their type, while a hand-written `u_weaselId` still gets the id.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { WeaselRenderer, registerProgram, type ShaderUniform } from '@weasel-js/renderer';
import { _resetProgramRegistryForTests } from '@weasel-js/renderer/test-seams';
import type { DrawCommand } from './DrawCommand';
import type { WebGLDevice } from './gpu/webgl/WebGLDevice';

const S = 8;

let renderer: WeaselRenderer | undefined;

afterEach(() => {
  renderer?.dispose();
  renderer = undefined;
  _resetProgramRegistryForTests();
});

function open(): { r: WeaselRenderer; gl: WebGL2RenderingContext } {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  renderer = new WeaselRenderer({ gl, width: S, height: S, dpr: 1 });
  return { r: renderer, gl: (renderer._gpu() as WebGLDevice).gl };
}

/** Two outputs, so the kit cannot wrap it; red is the shader's own `name` uniform. */
function twoOutputs(name: string, red: string): string {
  return `#version 300 es
precision highp float;
uniform highp float ${name};
uniform highp vec4 u_weaselId;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 idOut;
void main() {
  outColor = vec4(${red}, 0.0, 0.0, 1.0);
  idOut = vec4(u_weaselId.rgb, 1.0);
}
`;
}

describe('a WebGL shader the kit cannot wrap, inside a group at partial opacity', () => {
  it.each([
    ['weasel_colorAlpha', 'weasel_colorAlpha'],
    ['weasel_colorMatrix', 'weasel_colorMatrix'],
    ['weasel_colorBias', 'weasel_colorBias'],
  ])('keeps its own float %s, omitted or supplied, with no GL error', (name, red) => {
    const program = registerProgram(`unwrapped-${name}`, { glsl: { frag: twoOutputs(name, red) } });
    const { r, gl } = open();
    const draw = (uniforms: Record<string, ShaderUniform>): number => {
      gl.getError();
      const quad: DrawCommand = { kind: 'shader', program, uniforms, bounds: { x: 0, y: 0, width: S, height: S } };
      r.render([{ kind: 'group', alpha: 0.5, children: [quad] }]);
      expect(gl.getError()).toBe(gl.NO_ERROR);
      const px = new Uint8Array(4);
      gl.readPixels(S / 2, S / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px[0];
    };
    expect(draw({})).toBe(0);
    expect(draw({ [name]: 1 })).toBeGreaterThan(100);
  });

  it('keeps one of another type, and still writes the id it declares by hand', () => {
    const frag = twoOutputs('weasel_colorAlpha', 'weasel_colorAlpha.y').replace('uniform highp float weasel_colorAlpha', 'uniform highp vec2 weasel_colorAlpha');
    const program = registerProgram('unwrapped-vec2', { glsl: { frag } });
    const { r, gl } = open();
    const quad: DrawCommand = { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: S, height: S } };
    gl.getError();
    r.render([{ kind: 'group', alpha: 0.5, children: [quad] }]);
    expect(gl.getError()).toBe(gl.NO_ERROR);
    const ids = r.renderIds([{ kind: 'group', alpha: 0.5, pickId: 0x0a0b0c, children: [quad] }]);
    expect(ids.data[(S / 2) * ids.width + S / 2]).toBe(0x0a0b0c);
    expect(gl.getError()).toBe(gl.NO_ERROR);
  });
});
