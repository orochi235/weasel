import { COLOR_MATRIX_MEMBERS, SHADE_MAPPED_WGSL, STRAIGHT_RGB_WGSL, textureWgsl, uniformsWgsl } from './common';
import { PAINT_FILL_LOCATIONS, PAINT_VERTEX_MEMBERS, PAINT_VERTEX_WGSL } from './paintVertex';

/** `meshPaint/meshShader.ts` (`kit:mesh-gradient`) in WGSL: the premultiplied
 *  bake over `u_meshSize` through the group color matrix, transparent outside it. */
export const MESH_WGSL = /* wgsl */ `${uniformsWgsl([
  ...PAINT_VERTEX_MEMBERS, ...COLOR_MATRIX_MEMBERS, 'u_meshSize: vec2f', 'u_opacity: f32',
])}
${PAINT_VERTEX_WGSL}${textureWgsl('u_sampler', 0)}${textureWgsl('u_coverage', 2)}${SHADE_MAPPED_WGSL}${STRAIGHT_RGB_WGSL}
@fragment fn fs(in: VOut) -> WeaselOut {
  let t = in.v_world / u.u_meshSize;
  let texels = vec2f(textureDimensions(u_sampler));
  let uv = (t * (texels - 1.0) + 0.5) / texels;
  // Sampled before the box test: WGSL takes no implicit derivative past a branch on a varying.
  let texel = textureSample(u_sampler, u_sampler_sampler, uv);
  let coverage = textureSample(u_coverage, u_coverage_sampler, uv).a;
  let alpha = select(0.0, texel.a / max(coverage, 1e-10), coverage > 0.0);
  let outside = any(t < vec2f(0.0)) || any(t > vec2f(1.0));
  let shaded = shadeMapped(vec4f(straightRgb(texel), alpha)) * (coverage * u.u_opacity);
  return weasel_out(select(shaded, vec4f(0.0), outside), u.u_weaselId, u.u_weaselIdMap);
}
`;

export const MESH_LOCATIONS = PAINT_FILL_LOCATIONS;
