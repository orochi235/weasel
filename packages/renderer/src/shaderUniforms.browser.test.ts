/**
 * Array uniforms and re-registered programs against real WebGL2. The unit
 * tests can only show the renderer asked for `u_colors[0]`; these show every
 * slot of the array reached the shader, and a re-registered source reached
 * the screen on the next frame.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { WeaselRenderer, registerProgram, type ShaderUniform, registerTexture } from '@weasel-js/renderer';
import { _resetProgramRegistryForTests, _resetTextureRegistryForTests } from '@weasel-js/renderer/test-seams';

const W = 4;

function frag(pick: string): string {
  return `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec4 u_colors[4];
out vec4 outColor;
void main() {
  int i = int(clamp(floor(v_uv.x * 4.0), 0.0, 3.0));
  outColor = ${pick};
}`;
}

function setup(): { gl: WebGL2RenderingContext; renderer: WeaselRenderer } {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  return { gl, renderer: new WeaselRenderer({ gl, width: W, height: 1, dpr: 1 }) };
}

function draw(renderer: WeaselRenderer, gl: WebGL2RenderingContext, id: string, uniforms: Record<string, ShaderUniform>): number[][] {
  renderer.render([{ kind: 'shader', program: { id }, uniforms, bounds: { x: 0, y: 0, width: W, height: 1 } }]);
  const px = new Uint8Array(W * 4);
  gl.readPixels(0, 0, W, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return Array.from({ length: W }, (_, i) => Array.from(px.slice(i * 4, i * 4 + 4)));
}

const COLORS = new Float32Array([
  1, 0, 0, 1,
  0, 1, 0, 1,
  0, 0, 1, 1,
  1, 1, 1, 1,
]);

afterEach(() => {
  _resetProgramRegistryForTests();
  _resetTextureRegistryForTests();
});

function solidBitmap(r: number, g: number, b: number): Promise<ImageBitmap> {
  return createImageBitmap(new ImageData(new Uint8ClampedArray([r, g, b, 255]), 1, 1));
}

it('links a conditional GLSL entry point with explicit precision and keeps user uniforms separate', () => {
  const { gl, renderer } = setup();
  const source = `#version 300 es
#define COLOR_SLOT 0
layout(location = COLOR_SLOT) out highp vec4 outColor;
uniform highp float weasel_colorAlpha, weasel_colorMatrix, weasel_colorBias, u_weaselId, u_weaselIdMap;
#if __VERSION__ < 300
void main() {}
#else
void main(void);
void main() {
  outColor = vec4(weasel_colorAlpha + weasel_colorMatrix, weasel_colorBias + u_weaselId, u_weaselIdMap, 1.0);
}
#endif
`;
  try {
    renderer.registerProgram(registerProgram('browser-kit-names', { glsl: { frag: source } }));
    const pixels = draw(renderer, gl, 'browser-kit-names', {
      weasel_colorAlpha: 0.5, weasel_colorMatrix: 0.5, weasel_colorBias: 0.25, u_weaselId: 0.75, u_weaselIdMap: 1,
    });
    expect(pixels).toEqual(Array.from({ length: W }, () => [255, 255, 255, 255]));
  } finally {
    renderer.dispose();
  }
});

describe('array uniforms in a real context', () => {
  it('fills every slot of a vec4 array from one flat Float32Array', () => {
    const { gl, renderer } = setup();
    renderer.registerProgram(registerProgram('browser-array', { glsl: { frag: frag('u_colors[i]') } }));
    expect(draw(renderer, gl, 'browser-array', { u_colors: COLORS })).toEqual([
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255],
    ]);
    renderer.dispose();
  });

  it('draws a re-registered source on the next frame and deletes the old program', () => {
    const { gl, renderer } = setup();
    renderer.registerProgram(registerProgram('browser-hot', { glsl: { frag: frag('u_colors[i]') } }));
    draw(renderer, gl, 'browser-hot', { u_colors: COLORS });
    const before = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram;

    registerProgram('browser-hot', { glsl: { frag: frag('u_colors[3 - i]') } }, { replace: true });
    expect(draw(renderer, gl, 'browser-hot', { u_colors: COLORS })).toEqual([
      [255, 255, 255, 255], [0, 0, 255, 255], [0, 255, 0, 255], [255, 0, 0, 255],
    ]);
    expect(gl.getParameter(gl.CURRENT_PROGRAM)).not.toBe(before);
    expect(gl.isProgram(before)).toBe(false);
    renderer.dispose();
  });
});

describe('texture uniforms in a real context, on the frame that first uploads them', () => {
  const TWO_SAMPLERS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_left;
uniform sampler2D u_right;
out vec4 outColor;
void main() {
  outColor = v_uv.x < 0.5 ? texture(u_left, vec2(0.5)) : texture(u_right, vec2(0.5));
}`;

  it('keeps the first sampler bound while the second uploads', async () => {
    const { gl, renderer } = setup();
    renderer.registerProgram(registerProgram('browser-two-tex', { glsl: { frag: TWO_SAMPLERS } }));
    const u_left = registerTexture(await solidBitmap(255, 0, 0));
    const u_right = registerTexture(await solidBitmap(0, 0, 255));
    const px = draw(renderer, gl, 'browser-two-tex', { u_left, u_right });
    expect(px[0]).toEqual([255, 0, 0, 255]);
    expect(px[3]).toEqual([0, 0, 255, 255]);
    renderer.dispose();
  });
});

describe('a custom shader inside a group', () => {
  const RED = `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(1.0, 0.0, 0.0, 1.0); }`;
  /** Red into blue: blue takes red's value, red and green go to zero. */
  const SWAP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0];

  const pixel = (isolate: boolean, alpha: number, colorMatrix?: number[]): number[] => {
    const { gl, renderer } = setup();
    const program = registerProgram('browser-group-red', { glsl: { frag: RED } }, { replace: true });
    renderer.render([{
      kind: 'group', isolate, alpha, ...(colorMatrix && { colorMatrix }),
      children: [{ kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: W, height: 1 } }],
    }]);
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    renderer.dispose();
    return Array.from(px);
  };

  it('draws nothing at group alpha 0, isolated or not', () => {
    expect(pixel(false, 0)).toEqual([0, 0, 0, 0]);
    expect(pixel(true, 0)).toEqual([0, 0, 0, 0]);
  });

  it('takes the group\'s color matrix, isolated or not', () => {
    expect(pixel(false, 1, SWAP)).toEqual([0, 0, 255, 255]);
    expect(pixel(true, 1, SWAP)).toEqual([0, 0, 255, 255]);
  });
});

describe('linked uniform reflection', () => {
  it.each([
    ['conditional length', '#if 1\n#define RESERVED 1\n#else\n#define RESERVED 3\n#endif\nuniform float u_values[4 - RESERVED];', 'u_values[2]', 'u_values', [0, 0, 1]],
    ['inactive element type', '#if 0\nuniform vec2 u_values[2];\n#else\nuniform float u_values[2];\n#endif', 'u_values[1]', 'u_values', [0, 1]],
    ['negative constants', 'const int FIRST = -2, LAST = 2;\nuniform float u_values[LAST - FIRST + 1];', 'u_values[4]', 'u_values', [0, 0, 0, 0, 1]],
    ['macro alias', '#define COLOR_UNIFORM u_value\nuniform float COLOR_UNIFORM;', 'u_value', 'u_value', 1],
    ['macro precedence', '#define TAP_COUNT 1 + 3\nuniform float u_values[2 * TAP_COUNT];', 'u_values[4]', 'u_values', [0, 0, 0, 0, 1, 1, 1, 1]],
    ['local struct scope', 'struct Params { float weights[2]; };\nvoid helper() { struct Params { vec2 weights[4]; }; Params localParams; }\nuniform Params u_params;', 'u_params.weights[1]', 'u_params.weights', [0, 1]],
    ['optimized tail', 'uniform float u_values[4];', 'u_values[0]', 'u_values', [1, 0, 0, 0]],
  ] as const)('draws with %s', (id, declarations, expression, name, input) => {
    const { gl, renderer } = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const source = `#version 300 es
precision highp float;
${declarations}
out vec4 outColor;
void main() { outColor = vec4(${expression}, 0.0, 0.0, 1.0); }`;
      renderer.registerProgram(registerProgram(id, { glsl: { frag: source } }));
      const value = typeof input === 'number' ? input : Float32Array.from(input);
      expect(draw(renderer, gl, id, { [name]: value })[0]).toEqual([255, 0, 0, 255]);
      if (id === 'macro precedence') expect(warn).toHaveBeenCalledWith(expect.stringContaining('(5 elements)'));
      expect(gl.getError()).toBe(gl.NO_ERROR);
    } finally {
      warn.mockRestore();
      renderer.dispose();
    }
  });

  it('uses the active vertex array when the fragment declaration is disabled', () => {
    const { gl, renderer } = setup();
    try {
      const vert = `#version 300 es
in vec2 a_position;
uniform vec2 u_offsets[4];
void main() { gl_Position = vec4(a_position + u_offsets[3], 0.0, 1.0); }`;
      const frag = `#version 300 es
precision highp float;
#if 0
uniform vec2 u_offsets[2];
#endif
out vec4 outColor;
void main() { outColor = vec4(1.0, 0.0, 0.0, 1.0); }`;
      renderer.registerProgram(registerProgram('vertex-array', { glsl: { vert, frag } }));
      expect(draw(renderer, gl, 'vertex-array', { u_offsets: new Float32Array(8) })[0]).toEqual([255, 0, 0, 255]);
      expect(gl.getError()).toBe(gl.NO_ERROR);
    } finally {
      renderer.dispose();
    }
  });
});
