/** Valid WGSL the kit reads the same as its plainest spelling. */
import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../testing/fakeGpuDevice';
import { registerProgram, _resetProgramRegistryForTests } from '../../shaders/registerProgram';
import { holdsRawFragShader } from '../../paintedBounds';
import type { GpuTexture } from '../types';
import { WebGPUDevice } from './WebGPUDevice';
import type { WgpuProgram } from './wgpuProgram';
import { reflectEntries } from './wgslEntries';
import { liftDirectives } from './wgslLexical';
import { wgslTextureArrays } from './wgslNames';
import { reflectWgsl } from './wgslReflect';
import { assembleCustomWgsl } from './wgsl/customPrelude';

const STANDARD = { standardLayout: true };
const VS = '@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f { return vec4f(a_position, 0, 1); }';
const FS = '@fragment fn fs() -> @location(0) vec4f { return vec4f(1); }';

function device() {
  const fake = fakeGpuDevice();
  fake.context.configure({ device: fake.device, format: 'rgba8unorm' });
  const gpu = new WebGPUDevice(fake.device, fake.canvas as unknown as HTMLCanvasElement, fake.context, 'rgba8unorm', true);
  return { fake, gpu };
}

const sizeOf = (type: string, before = '') =>
  reflectWgsl(`${before} struct U { a: ${type} } @group(1) @binding(0) var<uniform> u: U;`, STANDARD).structs.get('U')!.size;

describe('directives', () => {
  it('moves one whole whose comment holds a semicolon', () => {
    const directive = 'diagnostic(off, derivative_uniformity /* tuning; revisit */);';
    expect(liftDirectives(`${directive}\nfn f() {}`)).toEqual({ directives: `${directive}\n`, bodies: ['\nfn f() {}'] });
    expect(assembleCustomWgsl({ frag: `${directive}\nfn fragment(in: Varyings) -> vec4f { return vec4f(1); }` }).startsWith(directive)).toBe(true);
  });

  it('moves one behind a comment ended by a carriage return, or any other WGSL line break', () => {
    for (const end of ['\r', '\r\n', '\u000b', '\u0085', '\u2028']) {
      const src = `// header${end}enable f16;${end}`;
      expect(liftDirectives(`${src}fn f() {}`), JSON.stringify(end)).toEqual({
        directives: '// header' + end + 'enable f16;\n', bodies: [`${end}fn f() {}`],
      });
    }
  });

  it('leaves one that never ends where it is', () => {
    expect(liftDirectives('enable f16\n@fragment fn fs() { let a = 1; }').directives).toBe('');
  });
});

describe('line endings', () => {
  it('finds the entry points of a module with carriage returns after its header comment', () => {
    const e = reflectEntries(['// header', VS, '// and', FS].join('\r'));
    expect([e.vertex, e.fragment]).toEqual(['vs', 'fs']);
  });
});

describe('bindings', () => {
  it('reads a uniform whose address space stands apart from var', () => {
    const [b] = reflectWgsl('struct Params { a: vec4f } @group(1) @binding(0) var /* */ < uniform > params : Params ;', STANDARD).bindings;
    expect(b).toEqual({ group: 1, binding: 0, name: 'params', kind: 'uniform', struct: 'Params' });
  });

  it('places one by a constant expression', () => {
    const src = 'const BASE = 0; const NEXT: u32 = BASE + 2; @group(1) @binding(BASE + 1) var t: texture_2d<f32>;'
      + ' @group(3 - 2,) @binding(NEXT) var t_sampler: sampler;';
    expect(reflectWgsl(src, STANDARD).bindings.map((b) => [b.group, b.binding])).toEqual([[1, 1], [1, 2]]);
  });

  it('reads a texture, sampler, and uniform struct by an alias', () => {
    const r = reflectWgsl(`
      alias Tex = texture_2d<Texel>; alias Texel = f32; alias Smp = sampler; alias Block = Params;
      struct Params { a: vec4f }
      @group(1) @binding(0) var<uniform> p: Block;
      @group(1) @binding(1) var t: Tex;
      @group(1) @binding(2) var t_sampler: Smp;`, STANDARD);
    expect(r.bindings.map((b) => [b.kind, b.struct])).toEqual([['uniform', 'Params'], ['texture', undefined], ['sampler', undefined]]);
    expect(() => reflectWgsl('alias T = texture_2d<u32>; @group(1) @binding(0) var t: T;', STANDARD)).toThrow('t is a texture_2d<u32>');
  });

  it('binds a texture and sampler of Unicode names', () => {
    const { gpu } = device();
    const program = gpu.createProgram({ wgsl: `
      @group(1) @binding(1) var 色: texture_2d<f32>;
      @group(1) @binding(2) var 色_sampler: sampler;
      ${VS} ${FS}` }) as WgpuProgram;
    program.lookupUniforms(['色']);
    const texture = {} as GpuTexture;
    program.setTexture('色', texture);
    const bound = program.boundTextures(1, new Set());
    expect([bound.length, bound.every((t) => t === texture)]).toEqual([2, true]);
  });

  it('writes a uniform by a path of Unicode names, and counts a texture array of one', () => {
    const { gpu } = device();
    const program = gpu.createProgram({ wgsl: `
      struct 光 { 色: vec4f, é: f32 }
      struct Params { 灯: array<光, 2> }
      @group(1) @binding(0) var<uniform> params: Params;
      ${VS} ${FS}` }) as WgpuProgram;
    program.lookupUniforms(['灯']);
    expect(program.has('灯[1].é')).toBe(true);
    expect(program.has('灯[2].é')).toBe(false);
    expect([...wgslTextureArrays(new Set(['色_0', '色_1']))]).toEqual([['色', 2]]);
  });
});

describe('uniform layouts', () => {
  it('follows an alias for a member, a component, and an element', () => {
    const r = reflectWgsl(`
      alias Tint = Color; alias Color = vec4<Scalar>; alias Scalar = f32; alias Row = array<Tint, 2>;
      struct Params { u_tint: Tint, rows: array<Row, 2>, k: Scalar }
      @group(1) @binding(0) var<uniform> params: Params;`, STANDARD);
    expect(r.structs.get('Params')!.members.map((m) => [m.name, m.offset])).toEqual([['u_tint', 0], ['rows', 16], ['k', 80]]);
  });

  it('refuses an alias that names itself, rather than following it forever', () => {
    expect(() => sizeOf('A', 'alias A = B; alias B = A;')).toThrow(/names itself/);
    expect(() => sizeOf('V', 'struct V { u: U }')).toThrow(/holds itself/);
  });

  it.each([
    ['COUNT', 'const COUNT = 8 * 2;', 16],
    ['N', 'const N = M - 1; const M: u32 = 0x10u;', 15],
    ['2 + 3 * 4', '', 14],
    ['(2 + 3) * 4', '', 20],
    ['1u << 3', '', 8],
    ['(64 >> 2)', '', 16],
    ['17 / 4 + 17 % 4', '', 5],
    ['-3 + 5', '', 2],
    ['~0u - 4294967290u', '', 5],
    ['6 & 3 | 8', '', 10],
    ['max(3, N)', 'const N = 7i;', 7],
    ['clamp(9, 1, 4)', '', 4],
    ['u32(N)', 'const N = 3i;', 3],
    ['Count(4)', 'alias Count = u32;', 4],
    ['select(4, 8, N > 2)', 'const N = 3;', 8],
    ['select(4, 8, WIDE && !TALL)', 'const WIDE = true; const TALL = WIDE;', 4],
    ['u32(-1i) - 4294967290', '', 5],
  ])('sizes array<vec4f, %s>', (size, before, count) => {
    expect(sizeOf(`array<vec4f, ${size}>`, before)).toBe(16 * count);
    expect(sizeOf(`array<vec4<f32>, ${size} , >`, before)).toBe(16 * count);
  });

  it.each([
    ['N', 'override N = 4;'], ['N', 'const N = N;'], ['4 / 0', ''], ['0', ''], ['1 << 70', ''], ['3i + 2u', ''],
    ['max(1, 2)', 'fn max(a: i32, b: i32) -> i32 { return a; }'], ['N', 'const N: u32 = -1;'], ['4.0', ''],
  ])('refuses array<vec4f, %s> after %s, naming it', (size, before) => {
    expect(() => sizeOf(`array<vec4f, ${size}>`, before)).toThrow(`array size in array<vec4f, ${size}>`);
  });

  it('takes a name the module declares over a type of WGSL\'s own', () => {
    expect(sizeOf('vec4f', 'struct vec4f { a: f32 }')).toBe(4);
  });
});

describe('entry points', () => {
  it('reads inputs and outputs through aliased structs', () => {
    const e = reflectEntries(`
      struct Vertex { @location(0) position: vec2f, @location(1) uv: Uv }
      struct Out { @location(0) color: vec4f, @location(FIRST + 1) id: vec4f }
      alias VertexInput = Vertex; alias ColorOutput = Out; alias Uv = vec2<u32>;
      const FIRST = 0;
      @vertex fn vs(v: VertexInput) -> @builtin(position) vec4f { return vec4f(v.position, 0, 1); }
      @fragment fn fs() -> ColorOutput { return Out(vec4f(1), vec4f(1)); }`);
    expect([...e.inputs]).toEqual([[0, 'f32'], [1, 'u32']]);
    expect(e.attributes.get('a_uv')).toBe(1);
    expect([...e.outputs]).toEqual([0, 1]);
  });

  it('writes the color of a module returning its outputs through an aliased struct', () => {
    const { fake, gpu } = device();
    const made = vi.spyOn(fake.device, 'createRenderPipeline');
    const program = gpu.createProgram({ wgsl: `struct Out { @location(0) color: vec4f } alias ColorOutput = Out;
      ${VS} @fragment fn fs() -> ColorOutput { return Out(vec4f(1)); }` });
    const geometry = gpu.createGeometry({
      vertexBuffers: [{ buffer: gpu.createBuffer('vertex', new Float32Array(6), 'static'), stride: 8,
        attributes: [{ location: 0, components: 2, offset: 0 }] }],
      indexBuffer: gpu.createBuffer('index', new Uint32Array([0, 1, 2]), 'static'), indexFormat: 'uint32',
    });
    gpu.beginPass({ target: null, viewport: { x: 0, y: 0, width: 64, height: 64 } });
    gpu.draw({ program, blend: null, colorWrite: true, stencil: null, ids: false }, geometry, 3);
    gpu.endPass();
    expect([...made.mock.calls.at(-1)![0].fragment!.targets][0]!.writeMask).toBe(0xf);
  });

  it('keeps a name two inputs share for the parameter, and reaches the struct member by its path', () => {
    for (const params of ['@location(0) position: vec2f, v: In', 'v: In, @location(0) position: vec2f']) {
      const e = reflectEntries(`struct In { @location(1) position: vec2f }
        @vertex fn vs(${params}) -> @builtin(position) vec4f { return vec4f(0); } ${FS}`);
      expect([e.attributes.get('position'), e.attributes.get('a_position'), e.attributes.get('v.position')]).toEqual([0, 0, 1]);
      expect([...e.inputs.keys()].sort()).toEqual([0, 1]);
    }
  });

  it('leaves a slip in a signature for the compiler to report', () => {
    const e = reflectEntries(`@vertex fn vs(@location(0) p vec2f) -> @builtin(position) vec4f { return vec4f(0); } ${FS}`);
    expect([e.vertex, e.fragment]).toEqual(['vs', 'fs']);
  });

  it('reads past a declaration outside the grammar', () => {
    expect(reflectEntries(`struct Broken { a b } ; const_assert 1 < 2; const = ; ${VS} ${FS}`).fragment).toBe('fs');
  });
});

describe('a fragment position read', () => {
  const raw = (frag: string) => {
    try {
      const program = registerProgram('spelled', { wgsl: { frag } });
      return holdsRawFragShader([{ kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 1, height: 1 } }]);
    } finally {
      _resetProgramRegistryForTests();
    }
  };

  it('is found through a Unicode name', () => {
    expect(raw('fn fragment(色: Varyings) -> vec4f { return vec4f(色.position.x); }')).toBe(true);
    expect(raw(`struct In { @builtin(position) 点: vec4f } ${VS}
      @fragment fn fs(色: In) -> @location(0) vec4f { return vec4f(色 . 点.x); }`)).toBe(true);
  });

  it('is not taken from a member that shares the parameter\'s name', () => {
    const module = (read: string) => `struct In { @location(0) at: vec2f } ${VS}
      @fragment fn fs(@builtin(position,) at: vec4f, in: In) -> @location(0) vec4f { return vec4f(${read}); }`;
    expect(raw(module('in.at.x'))).toBe(false);
    expect(raw(module('at.x'))).toBe(true);
  });
});
