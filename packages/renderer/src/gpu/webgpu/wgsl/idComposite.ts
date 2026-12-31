import { textureWgsl, uniformsWgsl } from './common';
import { SOURCE_QUAD_LOCATIONS, SOURCE_QUAD_WGSL } from './composite';

/**
 * `draw/idComposite.ts`'s program in WGSL, built with ids off as its GLSL is:
 * it writes location 1 alone, so its pipeline's location-0 target takes a
 * write mask of 0. `u_ids` is read with `textureLoad` and has no sampler.
 */
export const ID_COMPOSITE_WGSL = /* wgsl */ `${uniformsWgsl([
  'u_sourceUv: vec4f', 'u_colorMatrix: mat4x4f', 'u_colorBias: vec4f', 'u_groupId: vec4f', 'u_blendSource: vec4f', 'u_blendDest: vec4f',
  'u_owed: vec4f', 'u_resolution: vec2f', 'u_owedTail: vec2f', 'u_alpha: f32',
], false)}
${textureWgsl('u_source', 0)}@group(1) @binding(2) var u_ids: texture_2d<f32>;
${textureWgsl('u_parent', 3)}${SOURCE_QUAD_WGSL}
struct IdOut {
  @location(1) id: vec4f,
}

// The alpha a straight color shows at, once the groups around the parent map it.
fn owedAlpha(rgb: vec3f, a: f32) -> f32 {
  if (a <= 0.0) { return 0.0; }
  return saturate(dot(u.u_owed, vec4f(rgb, a)) + u.u_owedTail.x) * u.u_owedTail.y;
}

fn shows(a: f32) -> bool {
  return a > 0.0 && a >= u.u_groupId.a;
}

@fragment fn fs(in: VOut) -> IdOut {
  let uv = in.uv * u.u_sourceUv.xy + u.u_sourceUv.zw;
  let inside = all(uv >= vec2f(0.0)) && all(uv < vec2f(1.0));
  let src = select(vec4f(0.0), textureSample(u_source, u_source_sampler, uv), inside);
  let parent = textureSample(u_parent, u_parent_sampler, in.uv);
  let rgb = src.rgb / select(1.0, src.a, src.a > 0.0);
  let mapped = saturate(u.u_colorMatrix * vec4f(rgb, src.a) + u.u_colorBias);
  // Where nothing was painted claims nothing, as the color composite paints nothing there.
  let a = select(0.0, mapped.a * u.u_alpha, src.a > 0.0);
  // in.uv is already top-down, so this is GL's texel row turned over within
  // u_ids, which is stored the other way up from GL.
  let rows = i32(textureDimensions(u_ids).y);
  let texel = vec2i(vec2f(uv.x, 1.0 - uv.y) * u.u_resolution);
  let inner = select(vec4f(0.0), textureLoad(u_ids, vec2i(texel.x, rows - 1 - texel.y), 0), inside);
  var claim = vec4f(0.0);
  if (inner.a > 0.5) {
    claim = inner;
  } else if (u.u_groupId.r >= 0.0) {
    claim = vec4f(u.u_groupId.rgb, 1.0);
  }
  var o: IdOut;
  if (u.u_blendSource.w > 0.5) {
    // Each factor is c0 + ca * a + cd * d, of the group's alpha a and the parent's d.
    let d = parent.a;
    let k = vec3f(1.0, a, d);
    let added = a * dot(u.u_blendSource.xyz, k);
    let left = d * dot(u.u_blendDest.xyz, k);
    if (claim.a > 0.5 && shows(owedAlpha(mapped.rgb, added))) {
      o.id = claim;
    } else if (!shows(owedAlpha(parent.rgb / select(1.0, d, d > 0.0), left))) {
      o.id = vec4f(0.0);
    } else {
      discard;
    }
  } else if (claim.a > 0.5 && shows(a)) {
    o.id = claim;
  } else {
    discard;
  }
  return o;
}
`;

export const ID_COMPOSITE_LOCATIONS = SOURCE_QUAD_LOCATIONS;
