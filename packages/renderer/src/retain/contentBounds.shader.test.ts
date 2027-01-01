/** A retained group holding a custom shader is bounded by the shader's `bounds` when nothing can draw past them. */
import { afterEach, describe, expect, it } from 'vitest';
import { mat3, pathFromD } from '@weasel-js/geom';
import type { CommandPaint, Paint } from '@weasel-js/paint';
import { registerPaintDrawKind } from '../paintKinds';
import type { DrawCommand, ShaderDrawCommand } from '../DrawCommand';
import { programSourceOf, type ProgramSourceLookup } from '../shaders/programSources';
import { _resetProgramRegistryForTests, registerProgram } from '../shaders/registerProgram';
import { holdsRawFragShader, paintReadsRawPosition } from '../paintedBounds';
import { canBakeTiles } from './bakeTile';
import { WeaselRenderer } from '../WeaselRenderer';
import { registerEffect } from '../effects/types';
import { createGLRecorder } from '../testing/glRecorder';
import { contentBounds } from './contentBounds';

const W = 1000, H = 800;
const FILL = 'out vec4 o; void main() { o = vec4(1.0); }';

afterEach(() => _resetProgramRegistryForTests());

function shader(id: string, vert: string, frag: string): ShaderDrawCommand {
  return { kind: 'shader', program: registerProgram(id, { glsl: vert ? { vert, frag } : { frag } }), uniforms: {}, bounds: { x: 100, y: 50, width: 40, height: 20 } };
}

const bound = (cmd: ShaderDrawCommand) => contentBounds([cmd], mat3.translated(mat3.identity(), 300, 300), [], 2, W, H);

describe('contentBounds for a custom shader', () => {
  it('covers its bounds rect in device pixels, whatever the transform', () => {
    const r = bound(shader('plain', '', FILL));
    expect(r.x).toBeLessThanOrEqual(200);
    expect(r.y).toBeLessThanOrEqual(100);
    expect(r.x + r.width).toBeGreaterThanOrEqual(280);
    expect(r.y + r.height).toBeGreaterThanOrEqual(140);
    expect(r.width).toBeLessThan(100);
  });

  it('takes the whole buffer for a program with its own vertex shader', () => {
    expect(bound(shader('own-vert', 'void main() {}', FILL))).toEqual({ x: 0, y: 0, width: W, height: H });
  });

  it('takes the whole buffer for a program reading gl_FragCoord without u_fragOrigin', () => {
    const frag = 'out vec4 o; void main() { o = vec4(gl_FragCoord.x); }';
    expect(bound(shader('frag-coord', '', frag))).toEqual({ x: 0, y: 0, width: W, height: H });
  });

  it.each(['// u_fragOrigin', 'uniform vec2 u_fragOrigin;'])(
    'keeps full-buffer coordinates with an unused origin mention (%s)',
    (mention) => {
      const cmd = shader('unused-origin', '', `${mention}\nout vec4 o; void main() { o = vec4(gl_FragCoord.x); }`);
      expect(bound(cmd)).toEqual({ x: 0, y: 0, width: W, height: H });
      expect(holdsRawFragShader([cmd])).toBe(true);
    },
  );

  it('bounds a program reading gl_FragCoord through u_fragOrigin', () => {
    const frag = 'uniform vec2 u_fragOrigin; out vec4 o; void main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }';
    expect(bound(shader('frag-origin', '', frag)).width).toBeLessThan(100);
  });

  it('takes the whole buffer for a program nobody registered', () => {
    const cmd: ShaderDrawCommand = { kind: 'shader', program: { id: 'missing' }, uniforms: {}, bounds: { x: 0, y: 0, width: 1, height: 1 } };
    expect(bound(cmd)).toEqual({ x: 0, y: 0, width: W, height: H });
  });
});

describe('holdsRawFragShader', () => {
  it('finds a program reading gl_FragCoord without u_fragOrigin at any depth, and no other', () => {
    const raw = shader('raw-frag', '', 'out vec4 o; void main() { o = vec4(gl_FragCoord.x); }');
    const origin = shader('origin-frag', '', 'uniform vec2 u_fragOrigin; out vec4 o; void main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }');
    expect(holdsRawFragShader([{ kind: 'group', children: [raw] }])).toBe(true);
    expect(holdsRawFragShader([origin, shader('plain-frag', '', FILL)])).toBe(false);
  });
});

it('declines retention when a custom vertex shader is nested in an isolated buffer', () => {
  const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 2048, height: 64, dpr: 1 });
  const program = shader('viewport-vertex', 'void main() {}', FILL);
  try {
    r.render([{ kind: 'group', retain: 'plain', children: [program] }]);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
    r.render([{ kind: 'group', retain: 'isolated', isolate: true, children: [program] }]);
    expect(r.lastFrameStats().retained.declined).toBe(1);
    r.render([{ kind: 'group', retain: 'nested', children: [
      { kind: 'group', children: [{ kind: 'group', isolate: true, children: [program] }] },
    ] }]);
    expect(r.lastFrameStats().retained.declined).toBe(1);
  } finally {
    r.dispose();
  }
});

it('recognizes a renamed fragment position in a WGSL module', () => {
  const cmd = shader('wgsl-position-base', '', FILL);
  const program = registerProgram('wgsl-position', { wgsl: { frag: `
    @vertex fn vs() -> @builtin(position) vec4f { return vec4f(0); }
    @fragment fn fs(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
      return vec4f(pixel.x);
    }
  ` } });
  expect(holdsRawFragShader([{ ...cmd, program }])).toBe(true);
});

it.each([false, true])('checks whether an aliased WGSL position input is read (%s)', (reads) => {
  const program = registerProgram('wgsl-aliased', { wgsl: { frag: `
    struct Input { @builtin(position) pixel: vec4f, @location(0) world: vec2f, }
    alias First = Input;
    alias Second = First;
    @vertex fn vs() -> Input { return Input(vec4f(0), vec2f(0)); }
    @fragment fn fs(in: Second) -> @location(0) vec4f {
      return vec4f(${reads ? 'in.pixel.x' : 'in.world.x'});
    }
  ` } });
  expect(holdsRawFragShader([{ ...shader('wgsl-alias-base', '', FILL), program }])).toBe(reads);
});

it.each([
  ['in.world.x', false],
  ['(in.position.xy - kit.fragOrigin).x', false],
  ['in.position.x', true],
] as const)('checks the authored WGSL paint position read %s', (read, raw) => {
  const id = 'wgsl-position-paint';
  const release = registerPaintDrawKind({
    id,
    programs: { 'wgsl-position-paint-program': { wgsl: {
      frag: `fn fragment(in: PaintVaryings) -> vec4f { return vec4f(${read}); }`,
    } } },
  });
  try {
    expect(paintReadsRawPosition({ kind: id } as unknown as Paint)).toBe(raw);
  } finally {
    release();
  }
});

it('finds a raw GLSL read beside an origin-corrected read', () => {
  const cmd = shader('mixed-glsl', '', 'uniform vec2 u_fragOrigin; void main() { vec2 p = gl_FragCoord.xy - u_fragOrigin; float y = gl_FragCoord.y; }');
  expect(holdsRawFragShader([cmd])).toBe(true);
  expect(bound(cmd)).toEqual({ x: 0, y: 0, width: W, height: H });
});

it.each([
  'let p = in.position.xy - kit.fragOrigin; return vec4f(in.position.y);',
  'return vec4f(in. /* device pixel */ position.x);',
])('finds a raw WGSL read in %s', (body) => {
  const program = registerProgram('raw-wgsl', { wgsl: { frag: `fn fragment(in: Varyings) -> vec4f { ${body} }` } });
  const cmd = { ...shader('wgsl-base', '', FILL), program };
  expect(holdsRawFragShader([cmd])).toBe(true);
  expect(bound(cmd)).toEqual({ x: 0, y: 0, width: W, height: H });
});

it('rechecks a retained path when a registered paint starts reading raw fragment coordinates', () => {
  const id = 'raw-position-paint';
  const paint = { kind: id } as unknown as CommandPaint;
  const cmds: DrawCommand[] = [{ kind: 'path', path: pathFromD('M 0 0 H 20 V 20 Z'), fill: { paint } }];
  expect(holdsRawFragShader(cmds)).toBe(false);
  const register = (position: string) => registerPaintDrawKind({
    id, screenAnchored: true,
    programs: { [id]: { glsl: { vert: 'void main() {}', frag: `
      uniform vec2 u_fragOrigin;
      out vec4 o;
      void main() { o = vec4(${position}); }
    ` } } },
  });
  const release = register('gl_FragCoord.x');
  try {
    expect(holdsRawFragShader(cmds)).toBe(true);
  } finally {
    release();
  }
  const releaseCorrected = register('gl_FragCoord.x - u_fragOrigin.x');
  try {
    expect(holdsRawFragShader(cmds)).toBe(false);
  } finally {
    releaseCorrected();
  }
});

describe('a fragment position read hidden behind a GLSL macro', () => {
  const read = (id: string, frag: string) => holdsRawFragShader([shader(id, '', frag)]);
  const ORIGIN = 'uniform vec2 u_fragOrigin; out vec4 o;\n';

  it.each([
    ['a scaled object-like macro over the subtraction', '#define X gl_FragCoord.x - u_fragOrigin.x\nvoid main() { o = vec4(2.0 * X); }'],
    ['a function-like macro given the corrected read', '#define TWICE(x) 2.0 * x\nvoid main() { o = vec4(TWICE(gl_FragCoord.x - u_fragOrigin.x)); }'],
    ['a macro standing for an operator beside the read', '#define SCALE 2.0 *\nvoid main() { o = vec4(SCALE gl_FragCoord.x - u_fragOrigin.x); }'],
    ['a macro redefining u_fragOrigin', '#define u_fragOrigin vec2(0.0)\nvoid main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }'],
    ['a function-like macro given a macro for gl_FragCoord', '#define PIXEL gl_FragCoord\n#define X(p) ((p).x)\nvoid main() { o = vec4(X(PIXEL)); }'],
  ])('reads raw for %s', (label, body) => {
    expect(read(`macro-${label}`, ORIGIN + body)).toBe(true);
  });

  it('stays corrected for a parenthesized macro', () => {
    expect(read('macro-paren', `${ORIGIN}#define X (gl_FragCoord.x - u_fragOrigin.x)\nvoid main() { o = vec4(2.0 * X); }`)).toBe(false);
  });

  it('stays corrected for a function-like macro subtracting the origin from its argument', () => {
    expect(read('macro-fn-corrected', `${ORIGIN}#define X(p) (p.x - u_fragOrigin.x)\nvoid main() { o = vec4(2.0 * X(gl_FragCoord)); }`)).toBe(false);
  });

  it('ignores a raw read inside an inactive branch', () => {
    const frag = `${ORIGIN}#if 0\nfloat raw() { return gl_FragCoord.x; }\n#endif\nvoid main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }`;
    expect(read('macro-inactive', frag)).toBe(false);
  });
});

describe('a paint kind drawing with a program registered on its own', () => {
  const RAW = 'out vec4 o; void main() { o = vec4(gl_FragCoord.x); }';
  const CORRECTED = 'uniform vec2 u_fragOrigin; out vec4 o; void main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }';
  const painted = (kind: string): DrawCommand[] => [
    { kind: 'path', path: pathFromD('M 0 0 H 20 V 20 Z'), fill: { paint: { kind } as unknown as CommandPaint } },
  ];
  const listing = (kind: string, ids: string[]) => registerPaintDrawKind({ id: kind, registeredPrograms: ids, bind: () => ({ program: ids[0]! }) });

  it('is judged by the program it lists', () => {
    registerProgram('own-raw', { glsl: { frag: RAW } });
    registerProgram('own-corrected', { glsl: { frag: CORRECTED } });
    const releaseRaw = listing('lists-raw', ['own-raw']);
    const releaseCorrected = listing('lists-corrected', ['own-corrected']);
    try {
      expect(holdsRawFragShader(painted('lists-raw'))).toBe(true);
      expect(paintReadsRawPosition({ kind: 'lists-raw' } as unknown as Paint)).toBe(true);
      expect(holdsRawFragShader(painted('lists-corrected'))).toBe(false);
      expect(paintReadsRawPosition({ kind: 'lists-corrected' } as unknown as Paint)).toBe(false);
    } finally {
      releaseCorrected();
      releaseRaw();
    }
  });

  it('reads raw through a listed id with no source', () => {
    const release = listing('lists-missing', ['never-registered']);
    try {
      expect(holdsRawFragShader(painted('lists-missing'))).toBe(true);
      expect(paintReadsRawPosition({ kind: 'lists-missing' } as unknown as Paint)).toBe(true);
    } finally {
      release();
    }
  });

  it('is judged by the source the lookup says is drawn, not the one registered', () => {
    registerProgram('own-trial', { glsl: { frag: CORRECTED } });
    const release = listing('lists-trial', ['own-trial']);
    const drawn: ProgramSourceLookup = (key) => (key === 'own-trial' ? { glsl: { frag: RAW } } : programSourceOf(key));
    try {
      expect(paintReadsRawPosition({ kind: 'lists-trial' } as unknown as Paint)).toBe(false);
      expect(paintReadsRawPosition({ kind: 'lists-trial' } as unknown as Paint, undefined, drawn)).toBe(true);
      expect(holdsRawFragShader(painted('lists-trial'), drawn)).toBe(true);
      const text = {
        kind: 'text', x: 0, y: 0, style: {},
        runs: [{ text: 'a', fill: { paint: { kind: 'lists-trial' } } }],
      } as unknown as DrawCommand;
      expect(holdsRawFragShader([text])).toBe(false);
      expect(holdsRawFragShader([text], drawn)).toBe(true);
      expect(holdsRawFragShader([{ kind: 'text-layer', texts: [text] } as unknown as DrawCommand], drawn)).toBe(true);
    } finally {
      release();
    }
  });
});

it('keeps screen-coordinate shaders live even when they compensate for the target origin', () => {
  const frag = 'uniform vec2 u_fragOrigin; out vec4 o; void main() { o = vec4(gl_FragCoord.x - u_fragOrigin.x); }';
  expect(canBakeTiles([shader('screen-origin', '', frag)])).toBe(false);
  expect(canBakeTiles([shader('depth-only', '', 'out vec4 o; void main() { o = vec4(gl_FragCoord.z); }')])).toBe(true);
});

it('allows a local blend under a runnable effect and rejects one under a missing effect', () => {
  const { gl } = createGLRecorder();
  const renderer = new WeaselRenderer({ gl, width: 32, height: 32, dpr: 1 });
  try {
    const program = registerEffect('tile-effect', { glsl: FILL });
    const localBlend: DrawCommand = { kind: 'group', composite: 'destination-out', children: [] };
    const group: DrawCommand = { kind: 'group', effects: [{ program }], children: [localBlend] };
    expect(renderer.tiles.canBake([group])).toBe(true);
    expect(renderer.tiles.canBake([{ ...group, composite: 'copy' }])).toBe(false);
    expect(renderer.tiles.canBake([{ ...group, effects: [{ program: { ...program, id: 'missing-tile-effect' } }] }])).toBe(false);
  } finally {
    renderer.dispose();
  }
});
