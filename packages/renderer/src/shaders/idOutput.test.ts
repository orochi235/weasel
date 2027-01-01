import { describe, expect, it } from 'vitest';
import { idChannels, idOfTexel, withIdOutput, checkPickId, MAX_PICK_ID } from './idOutput';
import { FRAG_SRC, VERT_SRC } from './pathFill';
import { withKitColor } from './kitColor';
import { CUSTOM_VERT_SRC } from './customPrelude';

const FRAG = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  if (gl_FragCoord.x < 1.0) discard;
  fragColor = vec4(1.0);
}
`;

describe('withIdOutput', () => {
  it('pins the color output to location 0 and adds the id at location 1', () => {
    const out = withIdOutput(CUSTOM_VERT_SRC, FRAG)!;
    expect(out.frag).toContain('layout(location = 0) out vec4 fragColor;');
    expect(out.frag).toContain('layout(location = 1) out highp vec4 weasel_idOut;');
    expect(out.frag).toContain('weasel_straight.r + weasel_straight.g + weasel_straight.b + weasel_straight.a >= u_weaselId.a');
    expect(out.frag).toContain('uniform highp vec4 u_weaselId;');
    expect(out.frag.startsWith('#version 300 es')).toBe(true);
  });

  it('reads past a main or an output that sits only in a comment', () => {
    const frag = FRAG.replace('out vec4 fragColor;', `out vec4 fragColor;
/* void main() { fragColor = vec4(0.0); }
out vec4 oldColor; */
// void main() {}`);
    const out = withIdOutput(CUSTOM_VERT_SRC, frag)!;
    expect(out).not.toBeNull();
    expect(out.frag).toContain('weasel_straight.r + weasel_straight.g + weasel_straight.b + weasel_straight.a >= u_weaselId.a');
    expect(out.frag.split('\n').indexOf('void weasel_main() {')).toBe(frag.split('\n').indexOf('void main() {'));
  });

  it('runs the shader\'s own main before writing the id, and leaves the vertex stage alone', () => {
    const out = withIdOutput(CUSTOM_VERT_SRC, FRAG)!;
    expect(out.frag.match(/void main\(\)/g)).toHaveLength(1);
    expect(out.frag).toMatch(/void weasel_main\(\)[\s\S]*void main\(\) \{\n {2}weasel_main\(\);/);
    expect(out.vert).toBe(CUSTOM_VERT_SRC);
  });

  it('keeps every line where it was, so a compile error names the line written', () => {
    const out = withIdOutput(VERT_SRC, FRAG_SRC)!;
    expect(out.frag.split('\n').slice(0, FRAG_SRC.split('\n').length - 1))
      .toEqual(FRAG_SRC.split('\n').slice(0, -1).map((l) => l
        .replace(/^out vec4/, 'layout(location = 0) out vec4')
        .replace('void main()', 'void weasel_main()')));
  });

  it('finds the color output on a line it shares with another statement', () => {
    const compact = FRAG.replace('precision highp float;\nout vec4 fragColor;', 'precision highp float; out vec4 fragColor;');
    const out = withIdOutput(CUSTOM_VERT_SRC, compact)!;
    expect(out).not.toBeNull();
    expect(out.frag).toContain('precision highp float; layout(location = 0) out vec4 fragColor;');
  });

  it('reads past a helper\'s out parameter written on a line of its own', () => {
    const helper = FRAG.replace('void main() {', `void shade(
  in float t,
  out vec4 c
) { c = vec4(t); }
void main() {`);
    expect(withIdOutput(CUSTOM_VERT_SRC, helper)).not.toBeNull();
  });

  it('names its wrapper and output apart from a shader\'s own of the same names', () => {
    const taken = FRAG.replace('void main() {', 'float weasel_main(float weasel_idOut) { return weasel_idOut; }\nvoid main() {');
    const out = withIdOutput(CUSTOM_VERT_SRC, taken)!;
    expect(out.frag).toContain('float weasel_main(float weasel_idOut)');
    expect(out.frag).toContain('void weasel_main1() {');
    expect(out.frag).toContain('layout(location = 1) out highp vec4 weasel_idOut1;');
    expect(out.frag).toMatch(/void main\(\) \{\n {2}weasel_main1\(\);[\s\S]*?\n {2}weasel_idOut1 = /);
  });

  it('preserves CRLF and spliced comments while wrapping only active definitions', () => {
    const source = [
      '#version 300 es', 'precision highp float;', '#define SLOT (2 - 2)',
      '// The next line is still a comment \\', 'out vec4 hidden;',
      '#if __VERSION__ < 300', 'void main();', 'out vec4 inactive;',
      '#elif defined(GL_ES)', 'layout(location = SLOT)', 'out vec4 fragColor;',
      'void main(void);', 'void', 'main()', '{ fragColor = vec4(1.0); }',
      '#else', 'void main() {}', '#endif', '',
    ].join('\r\n');
    const frag = withIdOutput(CUSTOM_VERT_SRC, source)!.frag;
    const lines = frag.split('\r\n');
    const original = source.split('\r\n');
    expect(lines[3]).toBe(original[3]);
    expect(lines[4]).toBe(original[4]);
    expect(lines[7]).toBe(original[7]);
    expect(lines[9]).toBe(original[9]);
    expect(lines[11]).toBe('void weasel_main(void);');
    expect(lines[13]).toBe('weasel_main()');
    expect(lines[16]).toBe(original[16]);
  });

  it('recognizes declarations after a lone CR and preserves multiline output qualifiers', () => {
    const source = FRAG.replace('out vec4', '// comment\rout\rvec4').replaceAll('\n', '\r');
    const expected = source.replace('out\rvec4', 'layout(location = 0) out\rvec4')
      .replace('void main()', 'void weasel_main()');
    expect(withIdOutput(CUSTOM_VERT_SRC, source)?.frag.startsWith(expected)).toBe(true);
  });

  it('wraps position-dependent integer macros in ordinary expressions', () => {
    for (const expression of ['__LINE__', '__FILE__', 'AT_LINE']) {
      const frag = `#version 300 es
#define AT_LINE __LINE__
out vec4 color;
void main() { color = vec4(float(${expression})); }`;
      expect(withIdOutput(CUSTOM_VERT_SRC, frag)?.frag).toContain('void weasel_main()');
    }
    const frag = '#version 300 es\nout vec4 color;\nvoid main() { color = vec4(1.0); }';
    expect(withIdOutput(CUSTOM_VERT_SRC, frag.replace('out vec4', 'layout(location = __LINE__) out vec4'))).toBeNull();
    expect(withIdOutput(CUSTOM_VERT_SRC, frag.replace('out vec4 color;', '#if __LINE__ > 1\nout vec4 color;\n#endif'))).toBeNull();
  });

  it('treats a null directive between entry point tokens as whitespace', () => {
    const source = FRAG.replace('void main()', 'void\n#\nmain()');
    const kit = withKitColor(CUSTOM_VERT_SRC, source)!;
    expect(withIdOutput(CUSTOM_VERT_SRC, kit.frag)?.frag).toContain('void\n#\nweasel_kitMain()');
  });

  it('wraps the fragment without evaluating vertex-stage conditionals', () => {
    const vertex = CUSTOM_VERT_SRC + '\n#if __LINE__ > 1\n#endif';
    expect(withIdOutput(vertex, FRAG)?.vert).toBe(vertex);
  });

  it('leaves entry points gated by an unknown extension alone', () => {
    const source = FRAG.replace('void main()', '#ifdef GL_UNKNOWN_extension\nvoid main()') + '\n#endif';
    expect(withIdOutput(CUSTOM_VERT_SRC, source)).toBeNull();
  });

  it('allocates kit uniforms across both stages and ignores similar names', () => {
    const vert = CUSTOM_VERT_SRC.replace('void main', 'uniform float u_weaselId; uniform vec2 weasel_colorAlpha; void main');
    const frag = FRAG.replace('void main() {', 'uniform float weasel_colorBias; void main() { float u_weaselIdPreview = 1.0;');
    const color = withKitColor(vert, frag)!;
    expect(color.uniforms.get('weasel_colorAlpha')).toBe('weasel_colorAlpha1');
    expect(color.uniforms.get('weasel_colorBias')).toBe('weasel_colorBias1');
    expect(withIdOutput(vert, color.frag)?.uniforms.get('u_weaselId')).toBe('u_weaselId1');
    expect(withIdOutput(CUSTOM_VERT_SRC, frag)?.uniforms.get('u_weaselId')).toBe('u_weaselId');
    expect(withKitColor(CUSTOM_VERT_SRC, frag.replace('u_weaselIdPreview', 'weasel_colorAlphaPreview'))?.uniforms.get('weasel_colorAlpha'))
      .toBe('weasel_colorAlpha');
  });

  it('wraps a color output array when it occupies one attachment', () => {
    const source = FRAG.replace('out vec4 fragColor;', 'out vec4 fragColor[2 - 1];')
      .replace('fragColor =', 'fragColor[0] =');
    const kit = withKitColor(CUSTOM_VERT_SRC, source)!;
    expect(withIdOutput(CUSTOM_VERT_SRC, kit.frag)?.frag).toContain('fragColor[0].a');
    expect(withKitColor(CUSTOM_VERT_SRC, source.replace('[2 - 1]', '[2]'))).toBeNull();
  });

  it('leaves a shader alone that declares outputs of its own beyond one color', () => {
    const two = FRAG.replace('out vec4 fragColor;', 'layout(location = 0) out vec4 a;\nlayout(location = 1) out vec4 b;');
    expect(withIdOutput(CUSTOM_VERT_SRC, two)).toBeNull();
    expect(withIdOutput(CUSTOM_VERT_SRC, FRAG.replace('out vec4 fragColor;', 'layout(location = 2) out vec4 c;'))).toBeNull();
  });
});

describe('wrapping through the preprocessor', () => {
  const HEAD = '#version 300 es\nprecision highp float;\n';

  it('wraps an output and an entry point that macros name, emitting the active expansion', () => {
    const source = `${HEAD}#define ENTRY main\n#define OUTPUT out\nOUTPUT vec4 fragColor;\nvoid ENTRY() { fragColor = vec4(1.0); }\n`;
    const color = withKitColor(CUSTOM_VERT_SRC, source)!;
    expect(color.frag).toContain('#define');
    expect(color.frag).toMatch(/void\s+weasel_kitMain\s*\(/);
    expect(color.frag).toMatch(/layout\(location = 0\) out\s+vec4 fragColor;/);
    const ids = withIdOutput(CUSTOM_VERT_SRC, color.frag)!;
    expect(ids.frag).toContain('void weasel_main() {\n  weasel_kitMain();');
    expect(ids.frag).toContain('fragColor.a > 0.0');
  });

  it('recognizes a macro-named output type, and appends the expanded output name past an #undef', () => {
    const typed = `${HEAD}#define COLOR_TYPE vec4\nout COLOR_TYPE outputColor;\nvoid main() { outputColor = vec4(1.0, 0.0, 0.0, 1.0); }\n`;
    expect(withIdOutput(CUSTOM_VERT_SRC, typed)).not.toBeNull();
    expect(withKitColor(CUSTOM_VERT_SRC, typed)).not.toBeNull();
    const named = `${HEAD}#define COLOR fragColor\nout vec4 COLOR;\nvoid main() { COLOR = vec4(1.0); }\n#undef COLOR\n`;
    const out = withIdOutput(CUSTOM_VERT_SRC, named)!;
    expect(out.frag).toContain('weasel_idOut = fragColor.a > 0.0');
    expect(out.frag).not.toContain('COLOR.a');
  });

  it('puts the layout before a function-like macro that emits the whole declaration, and renames main in an argument', () => {
    const source = `${HEAD}#define DECL(t, n) out t n;\n#define ENTRY(n) void n()\nDECL(vec4, fragColor)\nENTRY(main) { fragColor = vec4(1.0); }\n`;
    const out = withIdOutput(CUSTOM_VERT_SRC, source)!;
    expect(out.frag).toMatch(/layout\(location = 0\) out vec4 fragColor\s*;/);
    expect(out.frag).toMatch(/void weasel_main\s*\(\)\s*\{/);
    expect(out.frag).toContain('#define');
  });

  it('adds layout only to the global output even if a qualifier macro is shared', () => {
    const param = 'void shade(OUT vec4 c) { c = vec4(1.0); }\nvoid main() { shade(fragColor); }\n';
    const direct = `${HEAD}#define OUT out\nOUT vec4 fragColor;\n${param}`;
    const out = withIdOutput(CUSTOM_VERT_SRC, direct)!;
    expect(out.frag).toMatch(/layout\(location = 0\) out\s+vec4 fragColor;/);
    expect(out.frag).toContain('void shade(OUT vec4 c)');
    const buried = `${HEAD}#define OUT out\n#define P const float k = 1.0; OUT\nP vec4 fragColor;\n${param}`;
    expect(withIdOutput(CUSTOM_VERT_SRC, buried)?.frag).toMatch(/const float k = 1\.0;\s+layout\(location = 0\) out/);
    const once = `${HEAD}#define P const float k = 1.0; out\nP vec4 fragColor;\nvoid main() { fragColor = vec4(k); }\n`;
    expect(withIdOutput(CUSTOM_VERT_SRC, once)?.frag).toMatch(/const float k = 1\.0;\s+layout\(location = 0\) out/);
  });

  it('leaves an authored macro call for the driver', () => {
    const source = `${HEAD}#define clamp(x, a, b) x\nout vec4 fragColor;\nvoid main() { fragColor = clamp(vec4(1.0), 0.0, 1.0); }\n`;
    const color = withKitColor(CUSTOM_VERT_SRC, source)!;
    expect(color.frag).toContain('fragColor = clamp(vec4(1.0), 0.0, 1.0);');
    expect(color.frag).toContain('#define');
    expect(color.frag).toContain('weasel_unit');
  });

  it.each([
    ['an empty leading expansion', '#define EMPTY\n#define OUT out\n#define DECL EMPTY OUT vec4 fragColor;\nDECL\nvoid shade(OUT vec4 c) {}', 'main'],
    ['repeated identical definitions', '#define ENTRY main\n#define ENTRY main\nout vec4 fragColor;', 'ENTRY'],
    ['a macro named location', '#define location tileLocation\nout vec4 fragColor;', 'main'],
  ])('chains kit color and ID output with %s', (_, declarations, entry) => {
    const source = `${HEAD}${declarations}\nvoid ${entry}() { fragColor = vec4(1.0); }`;
    const kit = withKitColor(CUSTOM_VERT_SRC, source)!;
    const ids = withIdOutput(CUSTOM_VERT_SRC, kit.frag)!;
    expect(ids.frag).toContain('#define');
    expect(ids.frag).toMatch(/layout\(location = 0\)\s+(?:#define[^\n]*\n#line[^\n]*\n)?out\s+vec4 fragColor/);
    expect(ids.frag).toContain('layout(location = 1)');
  });

  it('preserves operators and numbers in expansions without joining surrounding tokens', () => {
    const source = `${HEAD}#define NEG -1.0e-5\n#define STEP x++; x+=1.0;\nout vec4 fragColor;\nvoid main() { float x = -NEG; STEP fragColor = vec4(x); }`;
    const wrapped = withKitColor(CUSTOM_VERT_SRC, source)!;
    expect(wrapped.frag).toContain('float x = -NEG; STEP');
    expect(wrapped.frag).toMatch(/x\+\+; x\+=1\.0;/);
  });

  it('wraps across conditions it can now decide, and gives up on one drivers could decide differently', () => {
    const body = 'out vec4 fragColor;\nvoid main() {\n#if ENABLED(1)\n  fragColor = vec4(1.0);\n#else\n  fragColor = vec4(0.0);\n#endif\n}\n';
    expect(withIdOutput(CUSTOM_VERT_SRC, `${HEAD}#define ENABLED(x) ((x) != 0)\n${body}`)).not.toBeNull();
    const gated = `${HEAD}#if 1 || defined(GL_EXT_clip_cull_distance)\nout vec4 fragColor;\nvoid main() { fragColor = vec4(1.0); }\n#endif\n`;
    expect(withIdOutput(CUSTOM_VERT_SRC, gated)).not.toBeNull();
    const unsigned = `${HEAD}out vec4 fragColor;\n#if (~0u >> 31) == 1u\nvoid main() { fragColor = vec4(1.0); }\n#else\nvoid main() { fragColor = vec4(0.0); }\n#endif\n`;
    expect(withIdOutput(CUSTOM_VERT_SRC, unsigned)).toBeNull();
  });

  it.each([
    ['#define BLEND mix\n#define mix(a,b,t) BLEND(a,b,t)', 'BLEND(vec4(0.0), vec4(1.0), 0.5)'],
    ['#define ID(x) x', 'vec4(float(ID(\n__LINE__)))'],
    ['#define COLOR /* across\nlines */ vec4(1.0)', 'COLOR'],
    ['#define L 100\n#line L', 'vec4(1.0)'],
    ['#define GAIN 0.5\n#define GAIN 1.0', 'vec4(GAIN)'],
  ])('preserves driver preprocessing for %s', (directive, expression) => {
    const source = `${HEAD}${directive}\nout vec4 fragColor;\nvoid main() { fragColor = ${expression}; }`;
    const kit = withKitColor(CUSTOM_VERT_SRC, source)!;
    const ids = withIdOutput(CUSTOM_VERT_SRC, kit.frag)!;
    expect(ids.frag).toContain(directive);
    expect(ids.frag).toContain(`fragColor = ${expression};`);
  });

  it.each(['#endif', '#else', '#elif 1', '#if 1\n#else\n#else\n#endif'])(
    'leaves malformed conditionals for the compiler (%s)', (directive) => {
      const source = `${FRAG}\n${directive}`;
      expect(withKitColor(CUSTOM_VERT_SRC, source)).toBeNull();
      expect(withIdOutput(CUSTOM_VERT_SRC, source)).toBeNull();
    },
  );

  it('wraps with CRLF and spliced lines inside a macro call', () => {
    const source = [HEAD.trimEnd(), '#define DECL(t, n) \\', '  out t n;', 'DECL(vec4, \\', 'fragColor)', 'void main() { fragColor = vec4(1.0); }', '']
      .join('\r\n');
    const lines = withIdOutput(CUSTOM_VERT_SRC, source)!.frag.split('\r\n');
    expect(lines[3]).toMatch(/layout\(location = 0\) out vec4 fragColor\s*;/);
    expect(lines[3].endsWith('\\')).toBe(true);
    expect(lines[5]).toContain('void weasel_main()');
  });
});

describe('id encoding', () => {
  it('round-trips an id through the channels a texel stores', () => {
    for (const id of [1, 255, 256, 0x123456, MAX_PICK_ID]) {
      const bytes = new Uint8Array([...idChannels(id).map((c) => Math.round(c * 255)), 255]);
      expect(idOfTexel(bytes, 0)).toBe(id);
    }
  });

  it('reads an unclaimed texel as 0', () => {
    expect(idOfTexel(new Uint8Array([9, 9, 9, 0]), 0)).toBe(0);
  });

  it('refuses an id the texel cannot hold', () => {
    expect(() => checkPickId(MAX_PICK_ID + 1)).toThrow(RangeError);
    expect(() => checkPickId(1.5)).toThrow(RangeError);
    expect(() => checkPickId(-1)).toThrow(RangeError);
  });
});
