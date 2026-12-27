/**
 * Text painted through a registered paint kind, inside a blurred group and
 * lying mostly past the top edge of the buffer: its paint is rendered into a
 * scratch texture first, and that texture has to cover the glyphs the
 * effects buffer draws past the edge, or the blur reaching in loses them.
 * The paint is green only past the edge, so nothing but that reach can put
 * green on the canvas; a texture cut at the edge samples its clear edge row.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { registerFont } from '@weasel-js/font';
import type { Paint } from '@weasel-js/paint';
import { WeaselRenderer, registerPaintDrawKind, registerProgram, blur } from '@weasel-js/renderer';
import type { Effect } from './types';
import type { DrawCommand } from '../DrawCommand';
import metricsUrl from '../../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../../assets/fonts/inter/inter.png?url';

const FAMILY = 'text-paint-past-edge-inter';
const W = 64;
const H = 24;

const SCREEN_VERT = `#version 300 es
in vec2 a_position;
uniform mat3 u_proj;
uniform mat3 u_model;
out vec2 v_screen;
void main() {
  vec3 screen = u_model * vec3(a_position, 1.0);
  v_screen = screen.xy;
  gl_Position = vec4((u_proj * vec3(screen.xy, 1.0)).xy, 0.0, 1.0);
}
`;

const GREEN_ABOVE_FRAG = `#version 300 es
precision highp float;
in vec2 v_screen;
out vec4 outColor;
void main() { outColor = v_screen.y < 0.0 ? vec4(0.0, 1.0, 0.0, 1.0) : vec4(0.0); }
`;

let unregister: (() => void) | undefined;
let renderer: WeaselRenderer | undefined;

beforeAll(async () => {
  await registerFont(FAMILY, { weight: 400, style: 'normal' }, metricsUrl, atlasUrl);
  unregister = registerPaintDrawKind({
    id: 'past-edge-green',
    programs: { 'past-edge-green': { glsl: { vert: SCREEN_VERT, frag: GREEN_ABOVE_FRAG } } },
    bind: () => ({ program: 'past-edge-green' }),
  });
});

afterAll(() => unregister?.());

afterEach(() => {
  renderer?.dispose();
  renderer = undefined;
});

/** A line of text whose glyphs end a pixel or two into the buffer. */
const text = (paint: Paint): DrawCommand => ({
  kind: 'text', x: 4, y: -18,
  runs: [{
    text: 'HHHH', fontFamily: FAMILY, fontSize: 20, fontWeight: 400, fontStyle: 'normal',
    fill: { paint }, letterSpacing: 0,
    underline: false, strikethrough: false, overline: false, baselineShift: 0,
  }],
  style: {},
});

/** Green summed over the buffer, `cmd` drawn inside a group carrying `effects`. */
function green(cmd: DrawCommand, effects: Effect[] | undefined): number {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  renderer?.dispose();
  renderer = new WeaselRenderer({ gl, width: W, height: H, dpr: 1 });
  renderer.render([{ kind: 'group', effects, children: [cmd] }]);
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum = 0;
  for (let i = 0; i < W * H; i++) sum += px[i * 4 + 1] / 255;
  return sum;
}

describe('texture-painted text past the edge, inside a blurred group', () => {
  const painted = text({ kind: 'past-edge-green' } as unknown as Paint);

  it('feeds the blur the paint of glyphs past the edge', () => {
    expect(green(painted, blur({ radius: 6 }))).toBeGreaterThan(5);
  });

  it('puts no green on the canvas drawn without the blur', () => {
    expect(green(painted, undefined)).toBe(0);
  });
});

/** A texture limit the font's 512×256 atlas fits and the line of text below is more than twice as long as. */
const TILING_LIMIT = 512;
/** A limit the whole line fits, so its paint is drawn in one piece. */
const WHOLE_LIMIT = 2048;

it.each([
  ['tiled', 'v_screen.x', TILING_LIMIT, false],
  ['raw fragment coordinates', 'gl_FragCoord.x', WHOLE_LIMIT, false],
  ['corrected fragment coordinates', 'gl_FragCoord.x - u_fragOrigin.x', TILING_LIMIT, false],
  ['raw fragment coordinates in a program registered on its own', 'gl_FragCoord.x', WHOLE_LIMIT, true],
] as const)('keeps custom paint aligned under a clip with %s', (_name, position, limit, own) => {
  function frame(kind: string, textureLimit: number): Uint8Array {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 48;
    const gl = canvas.getContext('webgl2', { stencil: true })!;
    const getParameter = gl.getParameter.bind(gl);
    gl.getParameter = (name) => name === gl.MAX_TEXTURE_SIZE ? textureLimit : getParameter(name);
    const r = new WeaselRenderer({ gl, width: canvas.width, height: canvas.height, dpr: 1 });
    const cmd = text({ kind } as unknown as Paint);
    if (cmd.kind !== 'text') throw new Error('Expected text');
    r.render([{
      kind: 'group', clip: pathFromD('M 12 0 H 1190 V 36 H 12 Z'),
      children: [{ ...cmd, y: 4, runs: cmd.runs.map((run) => ({ ...run, text: 'H'.repeat(90) })) }],
    }]);
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    r.dispose();
    return pixels;
  }
  const register = (kind: string, x: string, registered = false) => {
    const source = { glsl: {
      vert: SCREEN_VERT,
      frag: GREEN_ABOVE_FRAG
        .replace('in vec2 v_screen;', 'in vec2 v_screen; uniform vec2 u_fragOrigin;')
        .replace('v_screen.y < 0.0', `mod(floor(${x}), 7.0) < 3.0`),
    } };
    // A program registered apart from the kind, and only listed by it, is judged by the same rule.
    if (registered) registerProgram(`${kind}-own`, source);
    return registerPaintDrawKind({
      id: kind,
      ...(registered ? { registeredPrograms: [`${kind}-own`] } : { programs: { [kind]: source } }),
      bind: () => ({ program: registered ? `${kind}-own` : kind }),
    });
  };
  const releaseReference = register('reference-stripes', 'v_screen.x');
  const releaseTest = register(own ? 'test-own-stripes' : 'test-stripes', position, own);
  try {
    const whole = frame('reference-stripes', WHOLE_LIMIT);
    expect(whole.some((value) => value !== 0)).toBe(true);
    expect(frame(own ? 'test-own-stripes' : 'test-stripes', limit)).toEqual(whole);
  } finally {
    releaseTest();
    releaseReference();
  }
});
