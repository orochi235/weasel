import { kitUniform } from '../shaders/kitUniforms';
/**
 * What a frame drawn by `WeaselRenderer.renderIds` carries beside its color:
 * which id each draw writes.
 */
import type { ShaderProgram } from '../shaders/ShaderProgram';
import { ID_MAP_UNIFORM, ID_UNIFORM, NO_PICK_ID, checkPickId, idChannels } from '../shaders/idOutput';
import { composeColorMatrix } from '../state/colorMatrix';
import type { DrawContext } from './drawContext';

/** A group's alpha and row-major 4×5 color matrix, owed to what it drew into a buffer of its own. */
export interface GroupMapping {
  readonly alpha: number;
  readonly colorMatrix: Float32Array;
}

/** An id frame's state, on `DrawContext.ids` while it draws. */
export interface IdFrame {
  /** The least alpha a fragment claims its pixel with. */
  readonly minAlpha: number;
  /** The program a group's ids composite with. */
  readonly composite: ShaderProgram;
  /** Inside groups drawn into buffers of their own: what their composites will do to what draws now. A fragment
   *  claims by the alpha this leaves it, as it would were none of them isolated. */
  readonly owed?: GroupMapping;
}

/** `outer ∘ inner`, as nested groups accumulate. */
export function composeMapping(outer: GroupMapping | undefined, inner: GroupMapping): GroupMapping {
  if (outer === undefined) return inner;
  return {
    alpha: outer.alpha * inner.alpha,
    colorMatrix: composeColorMatrix(outer.colorMatrix, inner.colorMatrix, new Float32Array(20)),
  };
}

/** `ids` for what draws inside a group whose composite owes `mapping`. */
export function idsWithin(ids: IdFrame, mapping: GroupMapping): IdFrame {
  return { ...ids, owed: composeMapping(ids.owed, mapping) };
}

/** Above every alpha a color matrix can map to. */
const NEVER = 1e9;
/** The least mapped alpha that shows at all. */
const FAINTEST = 1e-6;

/**
 * The mapped alpha, before the matrix's bias is added, that a fragment claims from: `clamp(x + bias) * alpha >=
 * minAlpha` solved for `x`, where nothing mapped to 0 claims.
 */
export function claimsFrom(minAlpha: number, owed: GroupMapping | undefined): number {
  if (owed === undefined) return minAlpha;
  const mapped = owed.alpha > 0 ? Math.max(minAlpha / owed.alpha, FAINTEST) : NEVER;
  return mapped > 1 ? NEVER : mapped - owed.colorMatrix[19];
}

/**
 * Whether the next draw with `program` writes its id, and if so, give the
 * program that id. Paint that carries no id, or a program that writes none,
 * leaves the ids beneath it as they were.
 */
export function idDrawn(ctx: DrawContext, ids: IdFrame, program: ShaderProgram): boolean {
  const id = ctx.state.pickId;
  if (id === NO_PICK_ID || !program.writesIds) return false;
  checkPickId(id);
  const [r, g, b] = idChannels(id);
  const { owed } = ids;
  const m = owed?.colorMatrix;
  const idUniform = kitUniform(program, ID_UNIFORM)!;
  const mapUniform = kitUniform(program, ID_MAP_UNIFORM)!;
  program.set4f(idUniform, r, g, b, claimsFrom(ids.minAlpha, owed));
  if (m) program.set4f(mapUniform, m[15], m[16], m[17], m[18] - 1);
  else program.set4f(mapUniform, 0, 0, 0, 0);
  return true;
}
