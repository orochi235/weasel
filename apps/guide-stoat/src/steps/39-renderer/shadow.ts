import { createPagesLayer, type PlacedPage, type RenderLayer } from '@weasel-js/core';
import { parseColor } from '@weasel-js/paint';
import { registerEffect, type Effect } from '@weasel-js/renderer';

/** A shadow under the page, in CSS pixels: how far it falls right and down, and how wide its falloff is. */
export interface PageShadow {
  x: number;
  y: number;
  softness: number;
}

/** Where the shadow falls before the slider moves it. */
export const SHADOW: PageShadow = { x: 4, y: 6, softness: 10 };

// --8<-- [start:shadow-glsl]
// Each tap reads the group's coverage at the shifted point, weighted by a binomial row in each direction, as the
// kit's blur weights its nine taps. GLSL's v runs up the buffer, so a shadow falling down the screen reads from
// higher v. The shadow goes under what the group drew: premultiplied, so it adds only where the source is not opaque.
const SHADOW_GLSL = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_source;
uniform vec2 u_texel;
uniform vec2 u_offset;
uniform float u_radius;
uniform vec4 u_color;
out vec4 outColor;

void main() {
  const float W[5] = float[5](0.2270270, 0.1945946, 0.1216216, 0.0540541, 0.0162162);
  vec2 shifted = v_uv - vec2(u_offset.x, -u_offset.y) * u_texel;
  vec2 stride = u_texel * (u_radius / 4.0);
  float cover = 0.0;
  for (int j = -4; j <= 4; j++) {
    for (int i = -4; i <= 4; i++) {
      float tap = texture(u_source, shifted + vec2(float(i), float(j)) * stride).a;
      cover += tap * W[abs(i)] * W[abs(j)];
    }
  }
  vec4 src = texture(u_source, v_uv);
  outColor = src + u_color * cover * (1.0 - src.a);
}
`;
// --8<-- [end:shadow-glsl]

// The same pass for WebGPU: a function the kit's prelude calls, its uniforms a struct at group 1. Every WGSL
// coordinate runs top-down, so the offset needs no flip.
const SHADOW_WGSL = /* wgsl */ `
struct Params {
  u_color: vec4f,
  u_offset: vec2f,
  u_radius: f32,
}
@group(1) @binding(0) var<uniform> params: Params;

fn effect(in: EffectVaryings) -> vec4f {
  var w = array<f32, 5>(0.2270270, 0.1945946, 0.1216216, 0.0540541, 0.0162162);
  let shifted = in.uv - params.u_offset * kit.texel;
  let stride = kit.texel * (params.u_radius / 4.0);
  var cover = 0.0;
  for (var j = -4; j <= 4; j++) {
    for (var i = -4; i <= 4; i++) {
      let tap = textureSampleLevel(source, source_sampler, shifted + vec2f(f32(i), f32(j)) * stride, 0.0).a;
      cover += tap * w[abs(i)] * w[abs(j)];
    }
  }
  let src = textureSampleLevel(source, source_sampler, in.uv, 0.0);
  return src + params.u_color * cover * (1.0 - src.a);
}
`;

// --8<-- [start:shadow-effect]
/** Registered once, when the module loads. The example owns the id, so a hot reload that runs the module again with
 *  edited source replaces it rather than throwing. */
const SHADOW_EFFECT = registerEffect('stoat:page-shadow', { glsl: SHADOW_GLSL, wgsl: SHADOW_WGSL }, { replace: true });

/** The pass that casts `shadow` in `color`, measured in device pixels: an effect's uniforms and its reach are in the
 *  buffer's pixels, so each CSS length is scaled by `dpr`. The reach covers the offset, the falloff, and the texel a
 *  linear sample reads past its tap. */
export function pageShadow(shadow: PageShadow, color: string, dpr: number): Effect[] {
  const [r, g, b, a] = parseColor(color);
  const x = shadow.x * dpr;
  const y = shadow.y * dpr;
  const radius = shadow.softness * dpr;
  return [{
    program: SHADOW_EFFECT,
    uniforms: { u_offset: [x, y], u_radius: radius, u_color: [r * a, g * a, b * a, a] },
    reach: Math.ceil(Math.abs(x) + Math.abs(y) + radius) + 1,
  }];
}

/** The document's paper, as Chapter 3's page layer draws it, with the shadow pass over it: the pages draw into a buffer of
 *  their own, the pass adds the shadow under them, and the result joins the frame. */
export function createShadowedPaperLayer(
  pages: readonly PlacedPage[],
  paper: string,
  shadow: PageShadow,
  color: string,
): RenderLayer<unknown> {
  return {
    ...createPagesLayer(pages, { fill: paper, id: 'paper', label: 'Paper' }),
    effects: (_view, dims) => pageShadow(shadow, color, dims.dpr),
  };
}
// --8<-- [end:shadow-effect]
