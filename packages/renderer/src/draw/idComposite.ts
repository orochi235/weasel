/** How a group drawn into a buffer of its own hands its ids to its parent. */
import { EFFECT_VERT_SRC } from '../effects/effectPrelude';
import type { EffectTarget, EffectTargets } from '../effects/EffectTargets';
import { ID_COMPOSITE_WGSL } from '../gpu/webgpu/wgsl/idComposite';
import { NO_PICK_ID, checkPickId, idChannels } from '../shaders/idOutput';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { GpuDevice, GpuStencilState, GpuTexture } from '../gpu/types';
import type { DrawContext } from './drawContext';
import { compositeOver, drawFullscreenQuad, returnToRenderTarget } from './effects';
import type { BlendFactor, BlendFactors } from '../effects/compositeOp';
import { composeMapping, type GroupMapping, type IdFrame } from './idFrame';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';
import type { Rect } from '@weasel-js/geom';

/** A group composited under an operator other than source-over, and the parent's color under it from before. */
export interface IdOperator {
  readonly blend: Readonly<BlendFactors>;
  /** `copyBackdrop`'s copy of the parent where the group composites, taken before its color did. */
  readonly backdrop: GpuTexture;
}

/**
 * Hand a group's ids back to its parent after its color composited: every
 * pixel the composite claims takes the id the group's children wrote there,
 * or, where an effect painted past them, the group's own, unless the group
 * carries none. A pixel it does not claim keeps the parent's. Its alpha is the
 * one the color composite lands, under the same `composite`, then mapped by
 * what the groups around it owe (`IdFrame.owed`).
 *
 * Under an `operator`, the blend's factors, read off the group's alpha and the parent's from `backdrop`, say what
 * the group adds and what it leaves of the parent: the group claims where what it adds reaches the frame's
 * `minAlpha`, and otherwise takes the parent's id away, leaving 0, where what is left of the parent does not.
 */
export function compositeIds(
  ctx: DrawContext, ids: IdFrame, color: GpuTexture, own: GpuTexture, rect: Rect,
  composite: GroupMapping, groupId: number, stencil: GpuStencilState | null, operator: IdOperator | undefined, source: Rect = rect,
): void {
  const program = ids.composite;
  const claims = groupId !== NO_PICK_ID;
  if (claims) checkPickId(groupId);
  program.setTexture('u_ids', own);
  // A negative red channel says the group carries no id of its own.
  const [r, g, b]: [number, number, number] = claims ? idChannels(groupId) : [-1, 0, 0];
  program.set4f('u_groupId', r, g, b, ids.minAlpha);
  // The source-over path never reads the parent; it is handed a texture no pass draws into.
  program.setTexture('u_parent', operator?.backdrop ?? color);
  if (operator) {
    program.set4f('u_blendSource', ...factorTerms(operator.blend.source), 1);
    program.set4f('u_blendDest', ...factorTerms(operator.blend.destination), 0);
    const m = ids.owed?.colorMatrix;
    program.set4f('u_owed', m?.[15] ?? 0, m?.[16] ?? 0, m?.[17] ?? 0, m?.[18] ?? 1);
    program.set2f('u_owedTail', m?.[19] ?? 0, ids.owed?.alpha ?? 1);
  } else {
    program.set4f('u_blendSource', 0, 0, 0, 0);
  }
  compositeOver(ctx, program, color, rect, operator ? composite : composeMapping(ids.owed, composite), { stencil, colorWrite: false, ids: true, blend: null }, source);
}

/** A blend factor as `c0 + ca * a + cd * d` of the group's alpha `a` and the parent's `d`. */
function factorTerms(factor: BlendFactor): [number, number, number] {
  switch (factor) {
    case 'zero': return [0, 0, 0];
    case 'one': return [1, 0, 0];
    case 'source-alpha': return [0, 1, 0];
    case 'one-minus-source-alpha': return [1, -1, 0];
    case 'destination-alpha': return [0, 0, 1];
    case 'one-minus-destination-alpha': return [1, 0, -1];
  }
}

const COPY = { blend: null, ids: false } as const;
const UNMAPPED: GroupMapping = { alpha: 1, colorMatrix: IDENTITY_COLOR_MATRIX };

/**
 * The parent's color under `rect` as it stands now, copied into a target of `targets` by `program` (the plain
 * composite) for the id composite to read: the parent's pass draws into its color, which no draw in it may sample.
 * The whole parent is drawn into the copy at an offset that puts `rect` at its corner.
 */
export function copyBackdrop(ctx: DrawContext, targets: EffectTargets, program: ShaderProgram, rect: Rect): EffectTarget | null {
  const parent = ctx.renderTarget?.pass.target;
  if (!parent?.color) return null;
  const [ox, oy] = ctx.renderTarget!.fragOrigin ?? [0, 0];
  const copy = targets.acquire(rect.width, rect.height);
  const gpu = ctx.gpu;
  gpu.endPass();
  gpu.beginPass({
    target: copy.target, clear: { color: true },
    viewport: { x: -(ox + rect.x), y: -(oy + ctx.deviceHeight! - rect.y - rect.height), width: parent.width, height: parent.height },
  });
  drawFullscreenQuad(ctx, program, parent.color, parent.width, parent.height, { composite: UNMAPPED, draw: COPY });
  returnToRenderTarget(ctx);
  return copy;
}

export const ID_COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_source;
uniform vec4 u_sourceUv;
uniform sampler2D u_ids;
uniform sampler2D u_parent;
uniform vec2 u_resolution;
uniform float u_alpha;
uniform mat4 u_colorMatrix;
uniform vec4 u_colorBias;
uniform vec4 u_groupId;
uniform vec4 u_blendSource;
uniform vec4 u_blendDest;
uniform vec4 u_owed;
uniform vec2 u_owedTail;
layout(location = 1) out highp vec4 o_id;

// The alpha a straight color shows at, once the groups around the parent map it.
float owedAlpha(vec3 rgb, float a) {
  if (a <= 0.0) return 0.0;
  return clamp(dot(u_owed, vec4(rgb, a)) + u_owedTail.x, 0.0, 1.0) * u_owedTail.y;
}

bool shows(float a) { return a > 0.0 && a >= u_groupId.a; }

void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y) * u_sourceUv.xy + u_sourceUv.zw;
  uv.y = 1.0 - uv.y;
  bool inside = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
  vec4 src = inside ? texture(u_source, uv) : vec4(0.0);
  vec4 parent = texture(u_parent, v_uv);
  vec3 rgb = src.rgb / (src.a > 0.0 ? src.a : 1.0);
  vec4 mapped = clamp(u_colorMatrix * vec4(rgb, src.a) + u_colorBias, 0.0, 1.0);
  // Where nothing was painted claims nothing, as the color composite paints nothing there.
  float a = src.a > 0.0 ? mapped.a * u_alpha : 0.0;
  vec4 inner = inside ? texelFetch(u_ids, ivec2(uv * u_resolution), 0) : vec4(0.0);
  vec4 claim = inner.a > 0.5 ? inner : u_groupId.r >= 0.0 ? vec4(u_groupId.rgb, 1.0) : vec4(0.0);
  if (u_blendSource.w > 0.5) {
    // Each factor is c0 + ca * a + cd * d, of the group's alpha a and the parent's d.
    float d = parent.a;
    vec3 k = vec3(1.0, a, d);
    float added = a * dot(u_blendSource.xyz, k);
    float left = d * dot(u_blendDest.xyz, k);
    if (claim.a > 0.5 && shows(owedAlpha(mapped.rgb, added))) o_id = claim;
    else if (!shows(owedAlpha(parent.rgb / (d > 0.0 ? d : 1.0), left))) o_id = vec4(0.0);
    else discard;
  } else if (claim.a > 0.5 && shows(a)) {
    o_id = claim;
  } else {
    discard;
  }
}
`;

/** The id composite's program, compiled on `gpu`. */
export function createIdComposite(gpu: GpuDevice): ShaderProgram {
  const program = gpu.createProgram(
    { glsl: { vert: EFFECT_VERT_SRC, frag: ID_COMPOSITE_FRAG }, wgsl: ID_COMPOSITE_WGSL }, { ids: false },
  );
  program.lookupUniforms([
    'u_source', 'u_sourceUv', 'u_ids', 'u_parent', 'u_resolution', 'u_alpha', 'u_colorMatrix', 'u_colorBias', 'u_groupId',
    'u_blendSource', 'u_blendDest', 'u_owed', 'u_owedTail',
  ]);
  program.lookupAttributes(['a_position', 'a_uv']);
  return program;
}
