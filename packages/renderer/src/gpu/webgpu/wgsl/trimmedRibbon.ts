import { pathFillCommonWgsl } from './pathFill';

const CLIPPED_COMMON_WGSL = /* wgsl */ `${pathFillCommonWgsl(['u_trim: vec2f'])}
fn trimmedAway(len: f32, span: vec2f) -> bool {
  let inside = len >= u.u_trim.x && len <= u.u_trim.y;
  let whole = u.u_trim.x <= 0.0 && span.x <= u.u_trim.y;
  if (span.y < 0.5) { return !inside; }
  if (span.y < 1.5) { return !whole; }
  return !inside || whole;
}
`;

/** `shaders/trimmedRibbon.ts` in WGSL: the solid path program, discarding
 *  what lies outside `u_trim`. */
export const TRIMMED_RIBBON_WGSL = /* wgsl */ `${CLIPPED_COMMON_WGSL}
struct VOut {
  @builtin(position) position: vec4f,
  @location(0) v_length: f32,
  @location(1) @interpolate(flat) v_span: vec2f,
}

@vertex fn vs(@location(0) a_position: vec2f, @location(1) a_trim: vec3f) -> VOut {
  var o: VOut;
  o.position = clipOf(screenOf(a_position));
  o.v_length = a_trim.x;
  o.v_span = a_trim.yz;
  return o;
}

@fragment fn fs(in: VOut) -> WeaselOut {
  if (trimmedAway(in.v_length, in.v_span)) { discard; }
  return weasel_out(shadeMapped(u.u_color), u.u_weaselId, u.u_weaselIdMap);
}
`;

export const TRIMMED_RIBBON_LOCATIONS = { a_position: 0, a_trim: 1 } as const;

/** The same with a color per vertex, as `PATH_FILL_VCOLOR_WGSL` has. */
export const TRIMMED_RIBBON_VCOLOR_WGSL = /* wgsl */ `${CLIPPED_COMMON_WGSL}
struct VOut {
  @builtin(position) position: vec4f,
  @location(0) v_length: f32,
  @location(1) @interpolate(flat) v_span: vec2f,
  @location(2) vertexColor: vec4f,
}

@vertex fn vs(@location(0) a_position: vec2f, @location(1) a_trim: vec3f, @location(2) a_vertexColor: vec4f) -> VOut {
  var o: VOut;
  o.position = clipOf(screenOf(a_position));
  o.v_length = a_trim.x;
  o.v_span = a_trim.yz;
  o.vertexColor = a_vertexColor;
  return o;
}

@fragment fn fs(in: VOut) -> WeaselOut {
  if (trimmedAway(in.v_length, in.v_span)) { discard; }
  return weasel_out(shadeMapped(u.u_color * in.vertexColor), u.u_weaselId, u.u_weaselIdMap);
}
`;

export const TRIMMED_RIBBON_VCOLOR_LOCATIONS = { a_position: 0, a_trim: 1, a_vertexColor: 2 } as const;
