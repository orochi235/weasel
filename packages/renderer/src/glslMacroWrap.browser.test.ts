/**
 * Custom GLSL whose output and entry point come through the preprocessor, wrapped and compiled by a real WebGL2
 * context: the unit tests show the rewritten text, only a driver shows it compiles, fades with its group and claims
 * its pick id.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { WeaselRenderer, registerProgram, type IdBuffer } from '@weasel-js/renderer';
import { _resetProgramRegistryForTests } from '@weasel-js/renderer/test-seams';
import type { DrawCommand } from './DrawCommand';
import type { WebGLDevice } from './gpu/webgl/WebGLDevice';

const S = 8;
const HEAD = '#version 300 es\nprecision highp float;\n';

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

/** Each paints opaque red. */
const SHADERS: [string, string][] = [
  ['an entry point and an output qualifier named by macros',
    '#define ENTRY main\n#define OUTPUT out\nOUTPUT vec4 fragColor;\nvoid ENTRY() { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }\n'],
  ['an output named by a macro undefined at the end, then redefined',
    '#define COLOR fragColor\nout vec4 COLOR;\nvoid main() { COLOR = vec4(1.0, 0.0, 0.0, 1.0); }\n#undef COLOR\n#define COLOR 0.0\n'],
  ['an output type named by a macro',
    '#define COLOR_TYPE vec4\nout COLOR_TYPE outputColor;\nvoid main() { outputColor = vec4(1.0, 0.0, 0.0, 1.0); }\n'],
  ['a function-like macro in a condition',
    '#define ENABLED(x) ((x) != 0)\nout vec4 fragColor;\nvoid main() {\n#if ENABLED(1)\n  fragColor = vec4(1.0, 0.0, 0.0, 1.0);\n#else\n  fragColor = vec4(0.0, 1.0, 0.0, 1.0);\n#endif\n}\n'],
  ['a condition an extension gate does not decide',
    '#if 1 || defined(GL_EXT_clip_cull_distance)\nout vec4 fragColor;\nvoid main() { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }\n#endif\n'],
  ['function-like macros that emit the whole output declaration and main',
    '#define DECL(t, n) out t n;\n#define ENTRY(n) void n()\nDECL(vec4, fragColor)\nENTRY(main) { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }\n'],
  ['a qualifier macro also used on a parameter',
    '#define OUT out\nOUT vec4 fragColor;\nvoid shade(OUT vec4 c) { c = vec4(1.0, 0.0, 0.0, 1.0); }\nvoid main() { shade(fragColor); }\n'],
  ['a macro over a built-in the wrapper calls, still defined at the end',
    '#define clamp(x, a, b) x\nout vec4 fragColor;\nvoid main() { fragColor = clamp(vec4(1.0, 0.0, 0.0, 1.0), 0.0, 1.0); }\n'],
  ['CRLF and spliced lines inside a macro call',
    '#define DECL(t, n) \\\r\n  out t n;\r\nDECL(vec4, \\\r\nfragColor)\r\nvoid main() { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }\r\n'],
];

describe('custom GLSL wrapped through its macros, in a real context', () => {
  it.each(SHADERS)('fades with its group and claims its pick id, for %s', (name, body) => {
    const program = registerProgram(`macro-wrap-${name.replace(/\W+/g, '-')}`, { glsl: { frag: HEAD + body } });
    const { r, gl } = open();
    const quad: DrawCommand = { kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: S, height: S } };
    const group: DrawCommand = { kind: 'group', alpha: 0.5, pickId: 7, children: [quad] };
    r.render([group]);
    const px = new Uint8Array(4);
    gl.readPixels(S / 2, S / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    expect(Math.abs(px[0] - 128)).toBeLessThanOrEqual(2);
    expect(Math.abs(px[3] - 128)).toBeLessThanOrEqual(2);
    expect(px[1]).toBe(0);
    const ids: IdBuffer = r.renderIds([{ ...group, alpha: 1 }]);
    expect(ids.data[(S / 2) * ids.width + S / 2]).toBe(7);
    expect(gl.getError()).toBe(gl.NO_ERROR);
  });
});
