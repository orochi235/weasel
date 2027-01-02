import { expect, it } from 'vitest';
import { withIdOutput } from './idOutput';
import { withKitColor } from './kitColor';

const VERT = '#version 300 es\nvoid main() { gl_Position = vec4(0.0); }';
const HEAD = '#version 300 es\nprecision highp float;\n';

function compile(source: string): { ok: boolean; log: string | null } {
  const gl = document.createElement('canvas').getContext('webgl2', { stencil: true })!;
  const shader = gl.createShader(gl.FRAGMENT_SHADER)!;
  try {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return { ok: gl.getShaderParameter(shader, gl.COMPILE_STATUS) as boolean, log: gl.getShaderInfoLog(shader) };
  } finally {
    gl.deleteShader(shader);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

it.each([
  ['indirect recursion', '#define BLEND mix\n#define mix(a,b,t) BLEND(a,b,t)\nout vec4 c;\nvoid main() { c = BLEND(vec4(0.0), vec4(1.0), 0.5); }'],
  ['position-dependent arguments', '#define ID(x) x\nout vec4 c;\nvoid main() { c = vec4(float(ID(\n__LINE__))); }'],
  ['a multiline directive comment', '#define COLOR /* note\ncontinued */ vec4(1.0)\nout vec4 c;\nvoid main() { c = COLOR; }'],
  ['a line directive operand', '#define LINE 100\n#line LINE\nout vec4 c;\nvoid main() { c = vec4(1.0); }'],
  ['a layout-name macro', '#define location unused\nout vec4 c;\nvoid main() { c = vec4(1.0); }'],
  ['macros shared between declarations', '#define OUT out\nOUT vec4 c;\nvoid paint(OUT vec4 x) { x = vec4(1.0); }\nvoid main() { paint(c); }'],
  ['a macro that emits the entry point', '#define ENTRY(n) void n()\nout vec4 c;\nENTRY(main) { c = vec4(1.0); }'],
  ['a shadowed built-in', 'out vec4 dot;\nfloat clamp;\nvoid main() { clamp = 1.0; dot = vec4(clamp); }'],
  ['a one-element array', 'out vec4 c[1];\nvoid main() { c[0] = vec4(1.0); }'],
])('preserves driver compilation through both wrappers for %s', (_, body) => {
  const source = HEAD + body;
  const kit = withKitColor(VERT, source);
  expect(kit).not.toBeNull();
  const ids = withIdOutput(VERT, kit!.frag);
  expect(ids).not.toBeNull();
  const original = compile(source);
  const wrapped = compile(ids!.frag);
  expect(wrapped.ok, wrapped.log ?? undefined).toBe(original.ok);
});

it.each(['#endif', '#if 1\n#else\n#else\n#endif', '#define GAIN 1.0\n#define GAIN 0.5'])(
  'lets the driver reject invalid directives (%s)', (directive) => {
    const source = `${HEAD}${directive}\nout vec4 c;\nvoid main() { c = vec4(1.0); }`;
    const color = withKitColor(VERT, source)?.frag ?? source;
    const ids = withIdOutput(VERT, color)?.frag ?? color;
    expect(compile(ids).ok).toBe(false);
  },
);
