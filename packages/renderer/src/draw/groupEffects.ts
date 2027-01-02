import { holdsRawFragShader } from '../paintedBounds';
import type { ProgramSourceLookup } from '../shaders/programSources';
import type { DrawCommand, GroupDrawCommand } from '../DrawCommand';
import type { EffectTarget, EffectTargets } from '../effects/EffectTargets';
import { compositeProgramId } from '../effects/composite';
import { blendFactorsOf, isOwnComposite, leavesUncovered } from '../effects/compositeOp';
import { effectInputReach, effectsReach, type Effect } from '../effects/types';
import { boxWithin, contentBox } from '../retain/contentBounds';
import type { GlMat3, Rect } from '@weasel-js/geom';
import type { DrawContext, DrawnPrograms } from './drawContext';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import { warnOnceUniform } from './customShader';
import { compositeOver, drawFullscreenQuad, insideBuffer, returnToRenderTarget, windowProjection } from './effects';
import { clipTest } from './stencil';
import { deviceScaleFor, type DeviceScale } from '../deviceScale';
import type { DrawOptions } from './drawTriangles';
import { flushForOwnDraw } from './clip';
import { flushBatch } from './flushBatch';
import { compositeIds, copyBackdrop } from './idComposite';
import { idsWithin } from './idFrame';
import { growRect, unionRects } from '@weasel-js/geom';

type Dispatch = (ctx: DrawContext, cmd: DrawCommand) => void;

const UNBLENDED: DrawOptions = { blend: null };

/** Effects buffer sides are rounded up to this, so a group whose bounds
 *  creep a pixel a frame does not reallocate its buffer every frame. */
const SIDE_STEP = 64;

/**
 * The rect of the drawing buffer, device pixels, a group's effects buffer
 * covers when it joins a target holding `window`: everything the group's
 * passes read on the way to a pixel inside `window`, which is what it paints
 * grown by how far its effects reach, within `window` grown by that much.
 * Content past the drawing buffer within that reach is drawn, so a blur near
 * an edge reads what lies past it. `null` when nothing the group paints
 * reaches `window`.
 *
 * Effects that do not say how far they reach may depend on where in the
 * buffer they run, so their input stays the drawing buffer. A composite that
 * changes pixels outside the group applies separately over the parent window.
 */
export function effectsWindow(
  cmd: GroupDrawCommand, transform: GlMat3, window: Rect,
  width: number, height: number, scale: DeviceScale, maxSide: number, lookup?: ProgramSourceLookup, programEpoch = 0,
): Rect | null {
  const reach = cmd.effects && cmd.effects.length > 0 ? effectsReach(cmd.effects) : 0;
  const coversWindow = isOwnComposite(cmd.composite) && !leavesUncovered(cmd.composite!);
  if (!Number.isFinite(reach)) {
    const inputReach = effectInputReach(cmd.effects!);
    if (!Number.isFinite(inputReach) || holdsRawFragShader(cmd.children, lookup, programEpoch)) return { x: 0, y: 0, width, height };
    const read = growRect(window, Math.ceil(inputReach));
    const w = Math.min(maxSide, read.width), h = Math.min(maxSide, read.height);
    return {
      x: cappedStart(read.x, read.width, window.x, window.x + window.width, w),
      y: cappedStart(read.y, read.height, window.y, window.y + window.height, h),
      width: w, height: h,
    };
  }
  const read = growRect(window, Math.ceil(reach));
  const box = contentBox([{ ...cmd, clip: undefined }], transform, [], scale, lookup);
  const rect = boxWithin(box, read);
  if (rect.width === 0 || rect.height === 0) return coversWindow ? window : null;
  if (holdsRawFragShader(cmd.children, lookup, programEpoch)) return { x: 0, y: 0, width, height };
  if (coversWindow) {
    const combined = unionRects([window, rect])!;
    const w = Math.min(maxSide, combined.width), h = Math.min(maxSide, combined.height);
    return {
      x: cappedStart(combined.x, combined.width, window.x, window.x + window.width, w),
      y: cappedStart(combined.y, combined.height, window.y, window.y + window.height, h),
      width: w, height: h,
    };
  }
  // Grown toward the buffer's far edges, and back inside it where it was, so
  // rounding does not cost it the frame's own projection.
  const w = Math.min(maxSide, Math.ceil(rect.width / SIDE_STEP) * SIDE_STEP);
  const h = Math.min(maxSide, Math.ceil(rect.height / SIDE_STEP) * SIDE_STEP);
  const inside = insideBuffer(rect, width, height);
  return {
    x: w < rect.width ? cappedStart(rect.x, rect.width, window.x, window.x + window.width, w)
      : inside && w <= width ? Math.min(rect.x, width - w) : rect.x,
    y: h < rect.height ? cappedStart(rect.y, rect.height, window.y, window.y + window.height, h)
      : inside && h <= height ? Math.min(rect.y, height - h) : rect.y,
    width: w, height: h,
  };
}

/**
 * Where a span of `cap` starts along one axis of a window `size` long from `start` that it cannot hold whole: over
 * the part of it between `visibleStart` and `visibleEnd` first, what is left of `cap` shared out to the margins
 * either side, so only pixels an effect reads off screen are lost.
 */
function cappedStart(start: number, size: number, visibleStart: number, visibleEnd: number, cap: number): number {
  const end = start + size;
  const v0 = Math.min(Math.max(start, visibleStart), end);
  const v1 = Math.max(Math.min(end, visibleEnd), v0);
  if (v1 - v0 >= cap) return v0;
  const spare = cap - (v1 - v0);
  const before = Math.min(v0 - start, Math.max(Math.floor(spare / 2), spare - (end - v1)));
  return v0 - before;
}

const holds = (outer: Rect, inner: Rect): boolean => outer.x <= inner.x && outer.y <= inner.y
  && outer.x + outer.width >= inner.x + inner.width && outer.y + outer.height >= inner.y + inner.height;

/** The compiled program of the effect `id`, or `null`, said once, where there is none. */
function effectProgram(ctx: Pick<DrawnPrograms, 'ensureProgram'>, id: string): ShaderProgram | null {
  const program = ctx.ensureProgram?.(id) ?? null;
  if (!program) warnOnceUniform(id, '(program)');
  return program?.refused ? null : program;
}

export function hasRunnableEffect(ctx: Pick<DrawnPrograms, 'ensureProgram'>, cmd: GroupDrawCommand): boolean {
  return cmd.effects !== undefined && cmd.effects.some((effect) => effectProgram(ctx, effect.program.id) !== null);
}

/** The effects of `cmd` that run, each with its program: one whose program is unavailable is skipped, and reaches
 *  nothing. */
function runnableEffects(ctx: DrawContext, cmd: GroupDrawCommand): { effect: Effect; program: ShaderProgram }[] {
  const out: { effect: Effect; program: ShaderProgram }[] = [];
  for (const effect of cmd.effects ?? []) {
    const program = effectProgram(ctx, effect.program.id);
    if (program) out.push({ effect, program });
  }
  return out;
}

/**
 * Draw a group's children into a buffer of their own, run its effects over
 * that buffer, and composite the result back where the group sits.
 *
 * The buffer covers `effectsWindow`, drawn under a projection aimed at its
 * own rect: the frame's own moved to its corner, so its pixels are the ones
 * drawing in place leaves.
 *
 * Three things are deliberately not inherited by the offscreen render:
 *
 * - **The clip.** A fresh buffer's stencil is empty, so a child drawn at the
 *   enclosing clip depth would test against bits that were never written and
 *   paint nothing. The enclosing clip belongs on the composite anyway — it
 *   clips the group's result, not the pixels an effect reads — so `clipDepth`
 *   restarts at 0 inside, which also hands nested clips a fresh budget.
 * - **Alpha and color**, for the same reason from the other end: fading on
 *   the way in would give the effect faded pixels to read, and fade them
 *   again on the way out. `pushIsolated` returns what the composite owes.
 * - **The scissor**, which belongs to the renderer's sub-rect within the
 *   default framebuffer and means nothing in an offscreen buffer.
 */
export function drawGroupWithEffects(
  ctx: DrawContext, cmd: GroupDrawCommand, targets: EffectTargets, width: number, height: number,
  dispatch: Dispatch,
): void {
  const gpu = ctx.gpu;
  const parentTarget = ctx.renderTarget ?? null;
  const scale = deviceScaleFor(width, height, ctx.widthCss, ctx.heightCss);
  const passes = runnableEffects(ctx, cmd);
  const effects = passes.map(({ effect }) => effect);
  const window = parentTarget?.window ?? ctx.canvasWindow ?? { x: 0, y: 0, width, height };
  const rect = effectsWindow(
    { ...cmd, effects }, ctx.state.transform, window,
    width, height, scale, ctx.imageCache.maxTextureSide, ctx.drawnProgramSource, ctx.drawnProgramEpoch,
  );
  if (!rect) return;
  // Anything staged belongs to the parent's buffer, not this one, and the
  // composite below draws under the parent's clips.
  flushForOwnDraw(ctx);

  const parentClipDepth = ctx.clipDepth;
  const parentClipStack = ctx.clipStack;
  const parentBatchClip = ctx.drawBatch.clip;
  const parentProjection = ctx.projection;

  const ids = ctx.ids;
  // In an id frame the children's ids are drawn here and stay here while the
  // passes, which read and write color alone, run on targets without them.
  const own = targets.acquire(rect.width, rect.height, ids !== undefined);
  let front = own;
  const groupId = cmd.pickId ?? ctx.state.pickId;
  const composited = ctx.state.pushIsolated({
    transform: cmd.transform,
    keepPaintFrame: cmd.keepPaintFrame,
    alpha: cmd.alpha,
    colorMatrix: cmd.colorMatrix,
    pickId: cmd.pickId,
  });
  if (ids) ctx.ids = idsWithin(ids, composited);
  ctx.clipDepth = 0;
  ctx.clipStack = [];
  ctx.drawBatch.clip = null;
  ctx.projection = windowProjection(rect, scale);
  const pass = { target: own.target, viewport: { x: 0, y: 0, width: rect.width, height: rect.height } };
  ctx.renderTarget = { pass, fragOrigin: [-rect.x, rect.y + rect.height - height], window: rect };

  let childrenFlushed = false;
  let backdrop: EffectTarget | null = null;
  try {
    try {
      gpu.endPass();
      gpu.beginPass({ ...pass, clear: { color: true, stencil: true } });

      for (const child of cmd.children) dispatch(ctx, child);
      flushBatch(ctx);
      childrenFlushed = true;

      // Passes replace rather than blend: each writes every texel of its target
      // from the whole of its source, and no pass target has a clip's bits.
      for (const { effect, program } of passes) {
        const back = targets.acquire(rect.width, rect.height);
        let issued = false;
        try {
          gpu.endPass();
          gpu.beginPass({ target: back.target, viewport: pass.viewport, clear: { color: true } });
          issued = drawFullscreenQuad(ctx, program, front.target.color!, rect.width, rect.height, {
            uniforms: effect.uniforms, programId: effect.program.id, windowOrigin: [rect.x, rect.y], draw: UNBLENDED,
          });
        } finally {
          if (!issued) targets.release(back);
        }
        if (issued) {
          if (front !== own) targets.release(front);
          front = back;
        }
      }
    } finally {
      if (!childrenFlushed) {
        ctx.drawBatch.reset();
        ctx.batchState = undefined;
      }
      // Back to the parent's buffer, and back under its rules.
      ctx.state.pop();
      ctx.ids = ids;
      ctx.clipDepth = parentClipDepth;
      ctx.clipStack = parentClipStack;
      ctx.drawBatch.clip = parentBatchClip;
      ctx.projection = parentProjection;
      ctx.renderTarget = parentTarget;
      returnToRenderTarget(ctx);
    }

    const composite = ctx.ensureProgram?.(compositeProgramId()) ?? null;
    if (composite) {
      const stencil = clipTest(ctx.clipDepth);
      const blend = isOwnComposite(cmd.composite) ? blendFactorsOf(cmd.composite!) : undefined;
      const reachesAll = blend && !leavesUncovered(cmd.composite!);
      const coverage = reachesAll && (!Number.isFinite(effectsReach(effects)) || !holds(rect, window)) ? window : rect;
      // What the operator leaves of the parent is read from the parent as it stood before the color lands.
      backdrop = ids && own.target.ids && blend ? copyBackdrop(ctx, targets, composite, coverage) : null;
      // The color alone: the ids composite next, from the group's own.
      compositeOver(ctx, composite, front.target.color!, coverage, composited, { stencil, blend, ids: false }, rect);
      if (ids && own.target.ids) {
        const operator = blend && backdrop ? { blend, backdrop: backdrop.target.color! } : undefined;
        compositeIds(ctx, ids, front.target.color!, own.target.ids, coverage, composited, groupId, stencil, operator, rect);
      }
    }
  } finally {
    if (backdrop) targets.release(backdrop);
    if (front !== own) targets.release(front);
    targets.release(own);
  }
}
