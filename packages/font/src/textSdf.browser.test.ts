/**
 * Glyph coverage run on a real GPU over a field written as arithmetic, a straight stem, so each case sets the stem's
 * width, its place in the pixel, and the scale exactly.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GLYPH_COVERAGE_GLSL } from './textSdf';

const N = 16;

interface Stem {
  /** Field units a device pixel along x and y. */
  perPx: readonly [number, number];
  /** Which way the stem runs. */
  runs: 'vertical' | 'horizontal';
  /** Device pixels across, and where its center lies. */
  width: number;
  center: number;
}

let gl: WebGL2RenderingContext;
let program: WebGLProgram;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 u_perPx;
uniform vec3 u_stem;
in vec2 v_uv;
out vec4 outColor;
// uv is in device pixels, so fieldPerUv is the field a pixel.
vec4 glyphTap(vec2 uv) {
  float horizontal = u_stem.z;
  float d = 0.5 * u_stem.x - abs(mix(uv.x, uv.y, horizontal) - u_stem.y);
  float field = clamp(0.5 + d * mix(u_perPx.x, u_perPx.y, horizontal), 0.0, 1.0);
  return vec4(field, 0.0, 0.0, 1.0);
}
${GLYPH_COVERAGE_GLSL}
void main() {
  outColor = vec4(glyphCoverage(glyphTap(v_uv), 2.0, 0.0, v_uv, u_perPx, vec2(0.5)), 0.0, 0.0, 1.0);
}`;

const VERT = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  v_uv = p * ${N}.0;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

beforeAll(() => {
  gl = new OffscreenCanvas(N, N).getContext('webgl2', { stencil: true })!;
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float render target');
  program = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, N, N);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture, 0);
  gl.viewport(0, 0, N, N);
});
afterAll(() => gl.getExtension('WEBGL_lose_context')?.loseContext());

/** Coverage along the line of pixels crossing the stem. */
function across({ perPx, runs, width, center }: Stem): number[] {
  gl.uniform2f(gl.getUniformLocation(program, 'u_perPx'), ...perPx);
  gl.uniform3f(gl.getUniformLocation(program, 'u_stem'), width, center, runs === 'horizontal' ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = new Float32Array(N * N * 4);
  gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, out);
  return Array.from({ length: N }, (_, i) => out[(runs === 'vertical' ? i + 5 * N : i * N + 5) * 4]!);
}

const ink = (cols: readonly number[]): number => cols.reduce((a, b) => a + b, 0);

/** A stem's ink at each of 32 places through one pixel. */
const swept = (stem: Omit<Stem, 'center'>): number[] =>
  Array.from({ length: 32 }, (_, k) => ink(across({ ...stem, center: 7 + k / 32 })));

describe('the area taps where a pixel spans two field units', () => {
  it('ink a stem a tenth of a pixel wide wherever it falls, in proportion to its width', () => {
    for (const runs of ['vertical', 'horizontal'] as const) {
      const inks = swept({ perPx: [2, 2], runs, width: 0.1 });
      expect(Math.min(...inks), `${runs} ${inks.map((v) => v.toFixed(3)).join(' ')}`).toBeGreaterThan(0.05);
      expect(ink(inks) / inks.length).toBeCloseTo(0.1, 1);
    }
  });

  it('move an edge\'s coverage steadily, with no stall between taps', () => {
    const wide = Array.from({ length: 33 }, (_, k) => across({ perPx: [2, 2], runs: 'vertical', width: 6, center: 7 + k / 32 })[4]!);
    const steps = wide.slice(1).map((v, i) => wide[i]! - v);
    expect(Math.max(...steps), steps.map((v) => v.toFixed(3)).join(' ')).toBeLessThan(0.05);
    // The left edge crosses pixel 4 over the whole sweep.
    expect(Math.min(...steps)).toBeGreaterThan(0.01);
  });

  it('leave a saturated exterior blank at 8 field units a pixel', () => {
    expect(across({ perPx: [8, 8], runs: 'vertical', width: 1, center: 2 }).slice(6)).toEqual(new Array(N - 6).fill(0));
  });
});

describe('text stretched four times along x', () => {
  const RUNS = ['vertical', 'horizontal'] as const;

  it('takes one device pixel to cross either way an edge runs', () => {
    // An edge of 24px canvas text as it moves through pixel 8, from half a pixel before its center to half past.
    const [vertical, horizontal] = RUNS.map((runs) => Array.from({ length: 17 }, (_, k) =>
      across({ perPx: [0.0625, 0.25], runs, width: 40, center: 28 + k / 16 })[8]!));
    vertical!.forEach((v, k) => expect(v).toBeCloseTo(horizontal![k]!, 4));
    expect(vertical![0]).toBeCloseTo(1, 4);
    expect(vertical![1]).toBeLessThan(1);
    expect(vertical![8]).toBeCloseTo(0.5, 4);
    expect(vertical![16]).toBeCloseTo(0, 4);
  });

  it('keeps a stem half a pixel wide wherever it falls', () => {
    for (const runs of RUNS) {
      // At the first scale it is read at the pixel's center alone, where a stem halfway between two inks least.
      for (const [perPx, least] of [[[0.0625, 0.25], 0.05], [[0.25, 1], 0.45], [[0.5, 2], 0.45]] as const) {
        const inks = swept({ perPx, runs, width: 0.5 });
        expect(Math.min(...inks), `${runs} ${perPx.join(':')} ${inks.map((v) => v.toFixed(3)).join(' ')}`).toBeGreaterThan(least);
      }
    }
  });
});
