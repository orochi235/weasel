import type { ShaderSource } from '../../../shaders/registerProgram';
import { NDC_WGSL } from './common';
import { ID_OUT_WGSL } from './idOut';
import { liftDirectives } from '../wgslLexical';
import { parseWgsl } from '../wgslModule';

/**
 * What a custom WGSL program is written against. A program supplies plain
 * functions and the kit supplies the entry points that call them:
 *
 *   fn fragment(in: Varyings) -> vec4f          required, premultiplied
 *   fn vertex(v: KitVertex) -> Varyings         optional (`wgsl.vert`)
 *
 * Both stages are one WGSL module, so a struct or binding both use is declared
 * once. A program's own uniforms are a struct at `@group(1) @binding(0)`, its
 * textures group-1 variables, each `texture_2d<f32>` named `x` beside a
 * `sampler` named `x_sampler`. Every coordinate is top-left origin.
 */
export const CUSTOM_PRELUDE_WGSL = /* wgsl */ `
struct Kit {
  proj: mat3x3f,
  view: mat3x3f,
  screenToLocal: mat3x3f,
  colorMatrix: mat4x4f,
  colorBias: vec4f,
  bounds: vec4f,
  weaselId: vec4f,
  weaselIdMap: vec4f,
  worldOrigin: vec2f,
  worldPhase: vec2f,
  fragOrigin: vec2f,
  colorAlpha: vec2f,
}
@group(0) @binding(0) var<uniform> kit: Kit;

struct KitVertex {
  @location(0) position: vec2f,
  @location(1) uv: vec2f,
}

struct Varyings {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) screen: vec2f,
  @location(2) world: vec2f,
  @location(3) worldLocal: vec2f,
}

fn kitVertex(v: KitVertex) -> Varyings {
  var o: Varyings;
  let s = kit.bounds.xy + v.uv * kit.bounds.zw;
  o.screen = s;
  o.uv = v.uv;
  o.worldLocal = (kit.screenToLocal * vec3f(s, 1.0)).xy;
  o.world = kit.worldOrigin + o.worldLocal;
  let clip = kit.proj * vec3f(s, 1.0);
  o.position = vec4f(clip.xy, 0.0, 1.0);
  return o;
}
// The group's color matrix and alpha on what fragment() paints, as shaders/kitColor.ts does in GLSL.
fn weasel_kitColor(c: vec4f) -> vec4f {
  if (kit.colorAlpha.y == 0.0) { return c; }
  var o = c;
  let matrix = kit.colorMatrix;
  if (c.a > 0.0 && (any(kit.colorBias != vec4f(0.0)) || any(matrix[0] != WEASEL_IDENTITY_4[0])
      || any(matrix[1] != WEASEL_IDENTITY_4[1]) || any(matrix[2] != WEASEL_IDENTITY_4[2])
      || any(matrix[3] != WEASEL_IDENTITY_4[3]))) {
    let m = saturate(matrix * vec4f(c.rgb / c.a, c.a) + kit.colorBias);
    o = vec4f(m.rgb * m.a, m.a);
  }
  return o * kit.colorAlpha.x;
}
const WEASEL_IDENTITY_4 = mat4x4f(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0);
${ID_OUT_WGSL}${NDC_WGSL}`;

/** The kit uniforms a custom program's draw sets, by the names the draw sets
 *  them under, and the `Kit` member each lands in under WGSL. `fragOrigin` is
 *  top-left, so it takes `u_fragOriginTop` rather than GLSL's bottom-left
 *  `u_fragOrigin`. */
export const CUSTOM_KIT_WGSL_NAMES: Readonly<Record<string, string>> = {
  u_proj: 'proj',
  u_view: 'view',
  u_screenToLocal: 'screenToLocal',
  u_bounds: 'bounds',
  u_worldOrigin: 'worldOrigin',
  u_worldPhase: 'worldPhase',
  u_fragOriginTop: 'fragOrigin',
  u_weaselId: 'weaselId',
  u_weaselIdMap: 'weaselIdMap',
  weasel_colorAlpha: 'colorAlpha',
  weasel_colorMatrix: 'colorMatrix',
  weasel_colorBias: 'colorBias',
};

/** Whether `code` is a whole module, declaring its own entry points, rather
 *  than the functions a prelude calls. */
export function declaresEntryPoints(code: string): boolean {
  return code.includes('vertex') && parseWgsl(code).declarations.some((d) => d.kind === 'function' && d.attributes.some((a) => a.name === 'vertex'));
}

export function wholeWgslModule(src: ShaderSource): string | undefined {
  if (!declaresEntryPoints(src.frag)) return undefined;
  if (src.vert !== undefined) throw new Error('weasel: a whole WGSL module declares its own vertex entry point and takes no vert');
  return src.frag;
}

/** The module a registered program's WGSL compiles to: a whole module as it
 *  is, a custom program's functions inside the prelude. */
export function wgslModuleOf(src: ShaderSource): string {
  return wholeWgslModule(src) ?? assembleCustomWgsl(src);
}

/** The module a custom WGSL program compiles to, with entry points `weasel_vs` and `weasel_fs`. */
export function assembleCustomWgsl(src: ShaderSource): string {
  const vertex = src.vert === undefined ? 'kitVertex(v)' : 'vertex(v)';
  const { directives, bodies: [frag, vert] } = liftDirectives(src.frag, src.vert ?? '');
  return `${directives}${CUSTOM_PRELUDE_WGSL}
${frag}
${vert}
@vertex fn weasel_vs(v: KitVertex) -> Varyings {
  var o = ${vertex};
  o.position = weasel_clip(o.position);
  return o;
}

@fragment fn weasel_fs(in: Varyings) -> WeaselOut {
  return weasel_out(weasel_kitColor(fragment(in)), kit.weaselId, kit.weaselIdMap);
}
`;
}
