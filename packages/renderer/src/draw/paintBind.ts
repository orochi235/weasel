import { getProgramSource } from '../shaders/registerProgram';
import type { Paint, TexturePaint } from '@weasel-js/paint';
import {
  getPaintDrawKind, isPaintKindKnown, type PaintBindContext, type PaintDrawKind, type PaintResources,
} from '../paintKinds';
import type { GpuDevice } from '../gpu/types';
import { resetOmittedUniforms, setUniforms } from './customShader';
import { createPaintResources } from '../paintResources';
import { getTexture, isOwnedTextureId } from '../textures/registerTexture';
import { declaredPrograms, programName, type ProgramKey } from '../shaders/kindPrograms';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import { beforeTransform } from '../gradientShape';
import { patternTileSpace } from '../math/patternSpace';
import type { DrawContext } from './drawContext';
import { drawModel, setAlphaUniform, setFragmentOrigin, setColorMatrixUniforms, setProjAndModel, setSolidPaintUniforms } from './uniforms';
import { isIdentityColorMatrix } from './foldColor';
import { gradientSpaceInverse, spaceInverseAbout, spaceToDevice } from './gradient';
import { noteTileDrawnAt, tileExtent } from './patternBatch';
import { uploadTexture } from './uploadTexture';
import { createPart, isDev } from '@weasel-js/registry';
import { warnOnce } from '../warnOnce';
import { setKitColor } from '../shaders/kitColor';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';

/** The texture half of a {@link PaintBindContext}: RGBA8 textures on `gpu`, bilinear and clamped. */
export function paintTextures(gpu: GpuDevice): Pick<PaintBindContext, 'createTexture' | 'deleteTexture'> {
  return {
    createTexture: (width, height, pixels) => gpu.createTexture('rgba8', PAINT_TEXTURE_SAMPLING,
      { width, height, data: pixels }),
    deleteTexture: (texture) => gpu.deleteTexture(texture),
  };
}

const PAINT_TEXTURE_SAMPLING = { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' } as const;

/** The narrow renderer surface a registered paint kind binds against, built
 *  once per frame context. `DrawContext` is not consumer surface. */
export const paintBindContext = createPart((ctx: DrawContext): PaintBindContext => {
  const gpu = ctx.gpu;
  return {
    get alpha() { return ctx.state.alpha; },
    spaceInverse: (units, about) => spaceInverseAbout(ctx, units, about),
    spaceToDevice: (units) => spaceToDevice(ctx, units),
    get maxTextureSize() { return ctx.imageCache.maxTextureSide; },
    resources: ctx.paintResources ?? unownedPaintResources(gpu),
    ramp: (ramp) => {
      const row = ctx.gradRamps.upload(ramp);
      return { texture: ctx.gradRamps.atlas()!, v: ctx.gradRamps.rowV(row) };
    },
    ...paintTextures(gpu),
  };
});

const unownedPaintResources = createPart<GpuDevice, PaintResources>(() => createPaintResources());

/**
 * Bind a registered kind's paint: the program its `bind` names, `u_proj` and
 * `u_model` (under `model` and `proj` where given), the group's color matrix
 * as `u_colorMatrix` and `u_colorBias` where the program declares them, and
 * the uniforms it hands back. `null` where the kind declines the paint, names
 * a program it does not declare, or its program is missing.
 */
export function bindPaintKind(
  ctx: DrawContext, fill: Paint, model?: GlMat3, proj?: GlMat3,
  origin?: Parameters<typeof setFragmentOrigin>[2],
): ShaderProgram | null {
  const kind = paintDrawKind(fill.kind);
  const binding = kind?.bind?.(paintBindContext(ctx), fill) ?? null;
  if (!kind || !binding) return null;
  const key = declaredKey(kind, binding.program);
  if (key === null) return null;
  const prog = ctx.ensureProgram?.(key) ?? ctx.programRegistry.get(key) ?? null;
  if (!prog) return null;
  if (typeof key === 'string' && ctx.gpu.language === 'glsl' && !hasPaintVertex(ctx, kind, key)) return null;
  resetOmittedUniforms(ctx, prog, binding.uniforms, 'paint');
  setProjAndModel(ctx, prog, model, proj);
  setFragmentOrigin(ctx, prog, origin);
  // The kind maps its own colors: the wrap its program has as a shader command stays at identity.
  setKitColor(prog, 1, IDENTITY_COLOR_MATRIX);
  bindKindColorMatrix(ctx, prog, key);
  if (binding.uniforms) setUniforms(ctx, prog, binding.program, binding.uniforms, false);
  return prog;
}

/**
 * The program `kind` names `id`: its own where `programs` declares one, else the registered one where
 * `registeredPrograms` lists it, else `null`. What the renderer judges a paint by before `bind` runs (whether it reads
 * its fragment position raw) is read from those, so an undeclared program would draw misplaced. Development warns once
 * for each.
 */
function declaredKey(kind: PaintDrawKind, id: string): ProgramKey | null {
  const own = declaredPrograms(kind).get(id);
  if (own) return own.key;
  if (kind.registeredPrograms?.includes(id)) return id;
  if (isDev()) {
    warnOnce(`paint-kind-undeclared-program:${kind.id}:${id}`,
      `weasel: paint kind "${kind.id}" bound program "${id}", which neither its programs nor its `
      + 'registeredPrograms declare, so the paint draws nothing; declare the program in programs, or list its id in '
      + 'registeredPrograms.');
  }
  return null;
}

function hasPaintVertex(ctx: DrawContext, kind: PaintDrawKind, id: string): boolean {
  const source = ctx.drawnProgramSource?.(id) ?? getProgramSource(id);
  if (source?.glsl?.vert) return true;
  if (isDev()) {
    warnOnce(`paint-kind-missing-vertex:${kind.id}:${id}`,
      `weasel: paint kind "${kind.id}" bound GLSL program "${id}" without a vertex stage.`);
  }
  return false;
}

function bindKindColorMatrix(ctx: DrawContext, prog: ShaderProgram, key: ProgramKey): void {
  if (prog.has('u_colorMatrix')) {
    setColorMatrixUniforms(ctx, prog);
    return;
  }
  if (isDev() && !isIdentityColorMatrix(ctx.state.colorMatrix)) {
    const name = programName(key);
    warnOnce(`paint-kind-color-matrix:${name}`, `weasel: program ${name} declares no u_colorMatrix, so a `
      + "group's color matrix does not reach the paint it draws; declare u_colorMatrix (mat4) and u_colorBias (vec4) "
      + 'and apply them as clamp(u_colorMatrix * color + u_colorBias, 0.0, 1.0).');
  }
}

/** The draw half for `kind`, warning once in development for a kind nothing
 *  registers or declares a loader for. A kind still loading stays quiet. */
export function paintDrawKind(kind: string | undefined): PaintDrawKind | undefined {
  const entry = getPaintDrawKind(kind);
  if (!entry && kind !== undefined && !isPaintKindKnown(kind)) {
    warnOnce(`paint-kind:${kind}`, `weasel: paint kind "${kind}" is not registered, so a paint of it draws nothing; `
      + 'check the spelling, or register the kind (registerPaintKind or registerPaintDrawKind) before drawing with it.');
  }
  return entry;
}

/** Bind `prog` — the path program or the glyph one, which share every paint
 *  uniform — to draw `fill` under `model`. */
export function bindPattern(
  ctx: DrawContext,
  prog: ShaderProgram,
  fill: TexturePaint,
  model: GlMat3,
): ShaderProgram | null {
  const tex = fill.texture;
  const entry = getTexture(tex.id);
  if (!entry) {
    if (isDev() && !isOwnedTextureId(tex.id)) console.warn(`weasel: pattern TextureHandle "${tex.id}" not registered`);
    return null;
  }
  const inverse = gradientSpaceInverse(ctx, fill.units);
  if (!inverse) return null;
  const tileSpace = patternTileSpace(inverse, fill.origin ?? { x: 0, y: 0 }, fill.transform);
  if (!tileSpace) return null;
  const [tw, th] = tileExtent(fill, entry, ctx.textureCache.pixelSizeFor(tex.id, entry.source));
  const size = noteTileDrawnAt(ctx, tex.id, tileSpace, tw, th);
  const texture = uploadTexture(ctx, tex.id, entry, 'repeat', size);
  if (!texture) return null;

  // A path fill mesh carries a_position only, so the tile coordinate is
  // recovered per fragment from the screen position — the same route
  // gradients take through `u_worldInv`, and the reason this can't reuse
  // the image-fill shader, whose a_uv such a mesh leaves unbound.
  setProjAndModel(ctx, prog, model);
  setColorMatrixUniforms(ctx, prog);
  // The tile repeats, so whole tiles come out of the translation here, in
  // doubles: far from the origin a float32 has no bits left for the texel.
  tileSpace[6] -= Math.floor(tileSpace[6] / tw) * tw;
  tileSpace[7] -= Math.floor(tileSpace[7] / th) * th;
  prog.set('u_worldInv', 'mat3', mat3.toUniform(tileSpace));
  prog.set2f('u_tileSize', tw, th);
  prog.setTexture('u_sampler', texture);
  prog.set1f('u_opacity', fill.opacity ?? 1);
  setAlphaUniform(ctx, prog, ctx.state.alpha);
  return prog;
}

/** The gradient counterpart of `bindPattern`. */
export function bindGradient(
  ctx: DrawContext,
  prog: ShaderProgram,
  fill: Extract<Paint, { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }>,
  model: GlMat3,
): ShaderProgram | null {
  // Measured from the gradient's own start or center.
  const about = spaceInverseAbout(ctx, fill.units, fill.kind === 'linear-gradient' ? fill.from : fill.center);
  const aboutStart = about && (fill.kind === 'linear-gradient' ? about : beforeTransform(about, fill.transform));
  if (!aboutStart) return null;
  const row = ctx.gradRamps.upload(fill);

  setProjAndModel(ctx, prog, model);

  prog.set('u_worldInv', 'mat3', mat3.toUniform(aboutStart));
  setColorMatrixUniforms(ctx, prog);

  prog.setTexture('u_ramp', ctx.gradRamps.atlas());
  prog.set1f('u_rampV', ctx.gradRamps.rowV(row));
  setAlphaUniform(ctx, prog, ctx.state.alpha);
  prog.set1f('u_opacity', fill.opacity ?? 1);

  if (fill.kind === 'linear-gradient') {
    prog.set1i('u_gradKind', 0);
    const dx = fill.to.x - fill.from.x;
    const dy = fill.to.y - fill.from.y;
    const len = Math.hypot(dx, dy) || 1;
    prog.set2f('u_gradDir', dx / len, dy / len);
    prog.set1f('u_gradLen', len);
    prog.set1f('u_gradRadius', 0);
    prog.set1f('u_gradAngle', 0);
  } else if (fill.kind === 'radial-gradient') {
    prog.set1i('u_gradKind', 1);
    prog.set2f('u_gradDir', 0, 0);
    prog.set1f('u_gradLen', 0);
    prog.set1f('u_gradRadius', fill.radius);
    prog.set1f('u_gradAngle', 0);
  } else {
    // conic
    prog.set1i('u_gradKind', 2);
    prog.set2f('u_gradDir', 0, 0);
    prog.set1f('u_gradLen', 0);
    prog.set1f('u_gradRadius', 0);
    prog.set1f('u_gradAngle', fill.angle);
  }

  return prog;
}

/** Whether a paint of `kind` is drawn by the renderer's own path programs, and not by a registered kind's. */
export function drawnByKit(kind: string | undefined): boolean {
  switch (kind) {
    case undefined: case 'solid': case 'texture': case 'linear-gradient': case 'radial-gradient': case 'conic-gradient':
      return true;
    default:
      return false;
  }
}

/**
 * Bind the program, uniforms and textures for `fill`, and return the program.
 *
 * Split from the draw so a caller owning its own stencil state draws under
 * that and not the clip test — `drawPathStrokeStenciled` clips a doubled
 * ribbon to one side of the silhouette, which the clip test at depth 0 would
 * not.
 */
export function bindPathFillByKind(ctx: DrawContext, fill: Paint): ShaderProgram | null {
  if (!drawnByKit(fill.kind)) return bindPaintKind(ctx, fill);
  const kind = fill.kind ?? 'solid';
  if (kind === 'solid') return bindPathFillSolid(ctx, fill as { color: string; opacity?: number });
  if (kind === 'texture') return bindPathFillPattern(ctx, fill as TexturePaint);
  return bindPathFillGradient(ctx, fill as Extract<Paint, { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }>);
}

function bindPathFillSolid(
  ctx: DrawContext,
  fill: { color: string; opacity?: number },
): ShaderProgram {
  const prog = ctx.pathFill;
  setProjAndModel(ctx, prog);
  setSolidPaintUniforms(ctx, prog, fill.color, fill.opacity);
  setColorMatrixUniforms(ctx, prog);
  return prog;
}

function bindPathFillPattern(
  ctx: DrawContext,
  fill: TexturePaint,
): ShaderProgram | null {
  return bindPattern(ctx, ctx.patternFill, fill, drawModel(ctx));
}

function bindPathFillGradient(
  ctx: DrawContext,
  fill: Extract<Paint, { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }>,
): ShaderProgram | null {
  return bindGradient(ctx, ctx.gradFill, fill, drawModel(ctx));
}
