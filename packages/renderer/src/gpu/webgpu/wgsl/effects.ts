/**
 * `effects/builtins.ts`'s blur and vignette as WGSL effects: each a
 * `fn effect` for `assembleEffectWgsl`, its own uniforms a struct at group 1.
 * The kernels are symmetric, so the prelude's top-down uv changes nothing.
 */

export const BLUR_EFFECT_WGSL = /* wgsl */ `
struct Params {
  u_direction: vec2f,
  u_radius: f32,
}
@group(1) @binding(0) var<uniform> params: Params;

fn effect(in: EffectVaryings) -> vec4f {
  var w = array<f32, 5>(0.2270270, 0.1945946, 0.1216216, 0.0540541, 0.0162162);
  let stride = params.u_direction * kit.texel * (params.u_radius / 4.0);
  var sum = textureSample(source, source_sampler, in.uv) * w[0];
  for (var i = 1; i < 5; i++) {
    let off = stride * f32(i);
    sum += textureSample(source, source_sampler, in.uv + off) * w[i];
    sum += textureSample(source, source_sampler, in.uv - off) * w[i];
  }
  return sum;
}
`;

export const VIGNETTE_EFFECT_WGSL = /* wgsl */ `
struct Params {
  u_amount: f32,
  u_feather: f32,
}
@group(1) @binding(0) var<uniform> params: Params;

fn effect(in: EffectVaryings) -> vec4f {
  let src = textureSample(source, source_sampler, in.uv);
  let pixel = kit.windowOrigin + in.uv * kit.resolution;
  let d = distance(pixel / kit.canvasSize, vec2f(0.5)) * 1.41421356;
  // smoothstep is undefined over an empty interval, so a feather that rounds to none cuts hard at the edge.
  let edge = 1.0 - params.u_feather;
  var t = step(1.0, d);
  if (edge < 1.0) {
    t = clamp((d - edge) / (1.0 - edge), 0.0, 1.0);
  }
  return src * (1.0 - params.u_amount * t * t * (3.0 - 2.0 * t));
}
`;

export const DILATE_EFFECT_WGSL = /* wgsl */ `
struct Params {
  u_radius: f32,
}
@group(1) @binding(0) var<uniform> params: Params;

fn effect(in: EffectVaryings) -> vec4f {
  let r = params.u_radius;
  let reach = min(i32(ceil(r + 1.0)), 33);
  var best = textureSampleLevel(source, source_sampler, in.uv, 0.0);
  let rim = r + 1.0;
  for (var dy = -reach; dy <= reach; dy++) {
    let span = i32(sqrt(max(rim * rim - f32(dy * dy), 0.0)));
    for (var dx = -span; dx <= span; dx++) {
      let w = clamp(rim - length(vec2f(f32(dx), f32(dy))), 0.0, 1.0);
      if (w > 0.0) {
        let tap = textureSampleLevel(source, source_sampler, in.uv + vec2f(f32(dx), f32(dy)) * kit.texel, 0.0);
        best = max(best, tap * w);
      }
    }
  }
  return best;
}
`;
