/**
 * GLSL ES 3.0 sources for a stroke ribbon clipped to a trim, flat and per-vertex-color.
 *
 * `a_trim` is `ClipRibbon.trim` from `@weasel-js/stroke`: the vertex's arc
 * length along its subpath, the length of the closed subpath it belongs to, and
 * which kind of vertex it is (0 open, 1 a closed subpath built closed, 2 one
 * opened at its seam). `u_trim` is the window of lengths drawn, ends included,
 * of the subpath or subpaths this draw covers (`ClipRange`).
 * The fragment stages are the solid path programs'.
 */
import { FRAG_SRC, PATH_FILL_UNIFORMS, VCOLOR_FRAG_SRC } from './pathFill';

export const TRIMMED_RIBBON_VERT_SRC = /* glsl */ `#version 300 es
layout(location = 0) in vec2 a_position;
layout(location = 1) in vec3 a_trim;
uniform mat3 u_proj;
uniform mat3 u_model;
uniform vec2 u_origin;
out float v_length;
flat out vec2 v_span;
void main() {
  vec3 screen = u_model * vec3(a_position - u_origin, 1.0);
  vec3 clip = u_proj * vec3(screen.xy, 1.0);
  gl_Position = vec4(clip.xy, 0.0, 1.0);
  v_length = a_trim.x;
  v_span = a_trim.yz;
}
`;

const CLIP_GLSL = /* glsl */ `
in float v_length;
flat in vec2 v_span;
uniform vec2 u_trim;
bool trimmedAway() {
  bool inside = v_length >= u_trim.x && v_length <= u_trim.y;
  bool whole = u_trim.x <= 0.0 && v_span.x <= u_trim.y;
  if (v_span.y < 0.5) return !inside;
  if (v_span.y < 1.5) return !whole;
  return !inside || whole;
}
`;

/** `frag`, one of the path program's fragment stages, discarding what lies outside `u_trim`. */
const clipped = (frag: string): string => frag
  .replace('out vec4 outColor;', `out vec4 outColor;\n${CLIP_GLSL}`)
  .replace('void main() {', 'void main() {\n  if (trimmedAway()) discard;');

export const TRIMMED_RIBBON_FRAG_SRC = clipped(FRAG_SRC);

export const TRIMMED_RIBBON_VCOLOR_VERT_SRC = TRIMMED_RIBBON_VERT_SRC
  .replace('in vec3 a_trim;', 'in vec3 a_trim;\nlayout(location = 2) in vec4 a_vertexColor;\nout vec4 v_vertexColor;')
  .replace('void main() {', 'void main() {\n  v_vertexColor = a_vertexColor;');

export const TRIMMED_RIBBON_VCOLOR_FRAG_SRC = clipped(VCOLOR_FRAG_SRC);

export const TRIMMED_RIBBON_UNIFORMS = [...PATH_FILL_UNIFORMS, 'u_trim'] as const;

export const TRIMMED_RIBBON_ATTRIBUTES = ['a_position', 'a_trim'] as const;

/** What the `layout` qualifiers say, the same in both builds so one upload of a ribbon serves both. */
export const TRIMMED_RIBBON_LOCATIONS = { a_position: 0, a_trim: 1 } as const;
export const TRIMMED_RIBBON_VCOLOR_LOCATIONS = { ...TRIMMED_RIBBON_LOCATIONS, a_vertexColor: 2 } as const;

export const TRIMMED_RIBBON_VCOLOR_ATTRIBUTES = [...TRIMMED_RIBBON_ATTRIBUTES, 'a_vertexColor'] as const;
