/**
 * The text layer's program: atlas glyphs kept on the GPU as one instance a
 * glyph, placed by the vertex stage, so a frame that only moves the camera
 * changes a uniform and nothing else (`draw/textLayer.ts`).
 *
 * The vertex stage is `placeGlyph` (`glyphCorners.ts`) on the GPU: corners, the
 * synthetic oblique, the glyph's own turn, the transform, and the growth a
 * glyph small enough for area coverage takes. The fragment stage is the
 * batch's, under one color matrix and no hull, so a glyph inks exactly as the
 * batch inks it.
 *
 * Instance attributes, four floats each:
 *   a_rect    x0 y0 x1 y1, the quad from its pen on the baseline, before the oblique
 *   a_uvRect  u0 v0 u1 v1
 *   a_pen     the pen's x and y in the span's space, and the turn's cos and sin
 *   a_color   straight-alpha color
 *   a_glyph   slot + 16 * mode (`packSlot`), plus `GLYPH_BOLD_FLAG` for a synthetic bold; tan of the
 *             oblique; and what a float32 rounded off the pen's x and y
 * A corner is placed as (pen - u_origin) + (what was rounded off + the turned corner), so a glyph far from the
 * span's origin lands as finely as one beside it, whatever the zoom. A compiler free to reorder float sums (Metal's,
 * under WebGPU) would add the small part to the pen first and round it off again, so the difference passes through an
 * integer xor with a zero the compiler can't see is one: the corner's index, shifted out.
 * Per vertex, `a_corner` is 0 to 3: top left, top right, bottom right, bottom left.
 */

import { GLYPH_AREA_FROM, GLYPH_AREA_MARGIN, SYNTH_BOLD_AMOUNT } from '@weasel-js/font';
import { BATCH_TEXTURE_SLOTS, batchFragSrc } from './batchFill';

export const GLYPH_LAYER_LOCATIONS = {
  a_corner: 0, a_rect: 1, a_uvRect: 2, a_pen: 3, a_color: 4, a_glyph: 5,
} as const;

/** Floats an instance takes. */
export const GLYPH_INSTANCE_FLOATS = 20;

/** Added to a glyph's packed slot and mode to draw it with the synthetic bold's shift. */
export const GLYPH_BOLD_FLAG = 4096;

const L = GLYPH_LAYER_LOCATIONS;

/** `glyphNeedsArea`'s threshold, which the vertex stage applies per glyph. */
const NEEDS_AREA = (GLYPH_AREA_FROM * 0.9).toFixed(6);

function glyphLayerVertSrc(area: boolean): string {
  return /* glsl */ `#version 300 es
layout(location = ${L.a_corner}) in float a_corner;
layout(location = ${L.a_rect}) in vec4 a_rect;
layout(location = ${L.a_uvRect}) in vec4 a_uvRect;
layout(location = ${L.a_pen}) in vec4 a_pen;
layout(location = ${L.a_color}) in vec4 a_color;
layout(location = ${L.a_glyph}) in vec4 a_glyph;
uniform mat3 u_proj;
uniform mat3 u_model;
uniform vec2 u_origin;
uniform vec2 u_devicePx;
uniform vec2 u_fieldScale[${BATCH_TEXTURE_SLOTS}];
out vec4 v_vertexColor;
out vec2 v_uv;
out float v_post;
flat out int v_texSlot;
flat out float v_paintMode;
flat out int v_matrix;
flat out vec2 v_ramp;${area ? '\nout vec2 v_cell;' : ''}

// Corner k of rect r, leaned about the baseline and turned about the pen, then
// moved to the pen and mapped through u_model.
vec2 corner(vec4 r, int k) {
  float x = (k == 1 || k == 2) ? r.z : r.x;
  float y = k >= 2 ? r.w : r.y;
  x -= y * a_glyph.y;
  vec2 d = vec2(x * a_pen.z - y * a_pen.w, x * a_pen.w + y * a_pen.z);
  uvec2 zero = uvec2(uint(k) >> 8u);
  vec2 pen = uintBitsToFloat(floatBitsToUint(a_pen.xy - u_origin) ^ zero);
  return (u_model * vec3(pen + (a_glyph.zw + d), 1.0)).xy;
}

void main() {
  int k = int(a_corner + 0.5);
  int flagged = int(a_glyph.x + 0.5);
  int packed = flagged % ${GLYPH_BOLD_FLAG};
  v_texSlot = packed % ${BATCH_TEXTURE_SLOTS};
  v_paintMode = float(packed / ${BATCH_TEXTURE_SLOTS});
  v_matrix = 0;
  v_ramp = vec2(0.0);
  v_vertexColor = a_color;
  v_post = flagged >= ${GLYPH_BOLD_FLAG} ? float(${SYNTH_BOLD_AMOUNT}) : 0.0;
  vec4 r = a_rect;
  vec4 t = a_uvRect;${area ? `
  vec2 size = r.zw - r.xy;
  vec2 uvSize = t.zw - t.xy;
  vec2 field = u_fieldScale[v_texSlot];
  v_cell = vec2(0.0);
  // The quad's top and left edges in device pixels: the transform's linear part of the turned edges, each axis at
  // its own device scale, as the drawing buffer rounds each side on its own.
  mat2 lr = mat2(u_model[0].xy, u_model[1].xy) * mat2(a_pen.z, a_pen.w, -a_pen.w, a_pen.z);
  vec2 top = u_devicePx * (lr * vec2(size.x, 0.0));
  vec2 side = u_devicePx * (lr * vec2(-size.y * a_glyph.y, size.y));
  float span = abs(top.x * side.y - top.y * side.x);
  if (span > 0.0) {
    // glyphNeedsArea: the field per pixel the fragment stage reads from dFdx(uv) and dFdy(uv).
    vec2 pu = top / uvSize.x;
    vec2 pv = side / uvSize.y;
    float fieldPerPx = 0.5 * (length(vec2(pv.y * field.x, pu.y * field.y)) + length(vec2(pv.x * field.x, pu.x * field.y)))
      / abs(pu.x * pv.y - pu.y * pv.x);
    if (fieldPerPx > ${NEEDS_AREA}) {
      // GLYPH_AREA_MARGIN device pixels across each pair of opposite edges, in the quad's own units.
      vec2 g = ${GLYPH_AREA_MARGIN.toFixed(1)} * size * vec2(length(side), length(top)) / span;
      r += vec4(-g, g);
      vec2 dt = uvSize * g / size;
      t += vec4(-dt, dt);
      v_cell = vec2((k == 1 || k == 2) ? 1.0 : 0.0, k >= 2 ? 1.0 : 0.0);
    }
  }` : ''}
  v_uv = vec2((k == 1 || k == 2) ? t.z : t.x, k >= 2 ? t.w : t.y);
  vec3 clip = u_proj * vec3(corner(r, k), 1.0);
  gl_Position = vec4(clip.xy, 0.0, 1.0);
}
`;
}

export const GLYPH_LAYER_VERT_SRC = glyphLayerVertSrc(false);
export const GLYPH_LAYER_AREA_VERT_SRC = glyphLayerVertSrc(true);
export const GLYPH_LAYER_FRAG_SRC = batchFragSrc(1);
export const GLYPH_LAYER_AREA_FRAG_SRC = batchFragSrc(1, false, true);

export const GLYPH_LAYER_UNIFORMS = [
  'u_proj', 'u_model', 'u_origin', 'u_devicePx', 'u_samplers', 'u_color', 'u_alpha', 'u_fieldScale', 'u_colorMatrix', 'u_colorBias',
] as const;

export const GLYPH_LAYER_ATTRIBUTES = Object.keys(GLYPH_LAYER_LOCATIONS);
