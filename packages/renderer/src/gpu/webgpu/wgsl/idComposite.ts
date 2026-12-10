import { textureWgsl, uniformsWgsl } from './common';
import { SOURCE_QUAD_LOCATIONS, SOURCE_QUAD_WGSL } from './composite';

/**
 * `draw/idComposite.ts`'s program in WGSL, built with ids off as its GLSL is:
 * it writes location 1 alone, so its pipeline's location-0 target takes a
 * write mask of 0. `u_ids` is read with `textureLoad` and has no sampler.
 */
export const ID_COMPOSITE_WGSL = /* wgsl */ `${uniformsWgsl([
  'u_colorMatrix: mat4x4f', 'u_colorBias: vec4f', 'u_groupId: vec4f', 'u_idErase: vec4f', 'u_resolution: vec2f', 'u_alpha: f32',
], false)}
${textureWgsl('u_source', 0)}@group(1) @binding(2) var u_ids: texture_2d<f32>;
${SOURCE_QUAD_WGSL}
struct IdOut {
  @location(1) id: vec4f,
}

@fragment fn fs(in: VOut) -> IdOut {
  let src = textureSample(u_source, u_source_sampler, in.uv);
  let rgb = select(vec3f(0.0), src.rgb / src.a, src.a > 0.0);
  // Where nothing was painted claims nothing, as the color composite paints nothing there.
  let a = select(0.0, saturate((u.u_colorMatrix * vec4f(rgb, src.a) + u.u_colorBias).a) * u.u_alpha, src.a > 0.0);
  // in.uv is already top-down, so this is GL's texel row turned over within
  // u_ids, which is stored the other way up from GL.
  let rows = i32(textureDimensions(u_ids).y);
  let texel = vec2i(vec2f(in.uv.x, 1.0 - in.uv.y) * u.u_resolution);
  let inner = textureLoad(u_ids, vec2i(texel.x, rows - 1 - texel.y), 0);
  var o: IdOut;
  o.id = vec4f(0.0);
  if (u.u_idErase.x > 0.5) {
    // An operator drawing none of the group: the parent's id goes where too little of the parent is left.
    if (u.u_idErase.y + u.u_idErase.z * a < u.u_groupId.a) {
      o.id = vec4f(0.0, 0.0, 0.0, 1.0);
    }
  } else if (a > 0.0 && a >= u.u_groupId.a) {
    if (inner.a > 0.5) {
      o.id = inner;
    } else if (u.u_groupId.r >= 0.0) {
      o.id = vec4f(u.u_groupId.rgb, 1.0);
    }
  }
  return o;
}
`;

export const ID_COMPOSITE_LOCATIONS = SOURCE_QUAD_LOCATIONS;
