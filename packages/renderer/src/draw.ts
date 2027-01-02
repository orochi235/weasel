import type { DrawCommand, GroupDrawCommand } from './DrawCommand';
import { mat3 } from '@weasel-js/geom';
import { getMesh } from './cache/cache';
import { isOwnComposite } from './effects/compositeOp';
import type { DrawContext, DrawnPrograms } from './draw/drawContext';
import { drawShader } from './draw/customShader';
import { enterGroupClip, leaveClip, flushForOwnDraw, MAX_GROUP_CLIPS } from './draw/clip';
import { drawGroupWithEffects, hasRunnableEffect } from './draw/groupEffects';
import { drawRetainedGroup } from './draw/retained';
import { drawPath } from './draw/pathPaint';
import { drawText } from './draw/text';
import { drawTextLayer } from './draw/textLayer';
import { drawImage, drawSprites, drawTile } from './draw/image';
import { flushBatch } from './draw/flushBatch';

export function dispatch(ctx: DrawContext, cmd: DrawCommand): void {
  switch (cmd.kind) {
    case 'group':  return drawGroup(ctx, cmd);
    case 'path':   return drawPath(ctx, cmd);
    case 'text':   return drawText(ctx, cmd);
    case 'text-layer': return drawTextLayer(ctx, cmd);
    case 'image':  return drawImage(ctx, cmd);
    case 'sprites': return drawSprites(ctx, cmd);
    case 'tile': return drawTile(ctx, cmd);
    case 'shader': flushForOwnDraw(ctx); return drawShader(ctx, cmd);
  }
}

/** Whether `cmd` draws into a buffer of its own before joining its parent. Effects whose programs are all missing
 *  do not make it: such a group paints straight through, as one with no effects would. */
function ownsSurface(ctx: Pick<DrawnPrograms, 'ensureProgram'>, cmd: GroupDrawCommand): boolean {
  return cmd.isolate === true || isOwnComposite(cmd.composite)
    || hasRunnableEffect(ctx, cmd);
}

/** Whether commands composite against pixels outside their own surfaces. */
export function readsTileBackdrop(
  commands: readonly DrawCommand[], ctx: Pick<DrawnPrograms, 'ensureProgram'> = {},
): boolean {
  return commands.some((cmd) => cmd.kind === 'group' &&
    (isOwnComposite(cmd.composite) || (!ownsSurface(ctx, cmd) && readsTileBackdrop(cmd.children, ctx))));
}

/** Whether a layer can be drawn through one additional clip without changing its backdrop. */
export function canDrawTileOverlay(
  commands: readonly DrawCommand[], ctx: Pick<DrawnPrograms, 'ensureProgram'> = {},
): boolean {
  return !readsTileBackdrop(commands, ctx) && fitsClipDepth(commands, ctx, 1);
}

function fitsClipDepth(
  commands: readonly DrawCommand[], ctx: Pick<DrawnPrograms, 'ensureProgram'>, depth: number,
): boolean {
  return commands.every((cmd) => {
    if (cmd.kind !== 'group') return true;
    const nested = depth + (cmd.clip ? 1 : 0);
    return nested <= MAX_GROUP_CLIPS && fitsClipDepth(cmd.children, ctx, ownsSurface(ctx, cmd) ? 0 : nested);
  });
}

export function drawGroup(ctx: DrawContext, cmd: GroupDrawCommand): void {
  if (cmd.retain !== undefined && drawRetainedGroup(ctx, cmd, ownsSurface(ctx, cmd), dispatch)) return;
  // A group with effects, or an isolated one, is a render-target boundary
  // rather than another accumulating frame. Without a renderer's buffer pool behind the context
  // there is nowhere to draw, so the effects are skipped and the children
  // paint straight through — a frame missing its blur, not a frame missing.
  if (ownsSurface(ctx, cmd) && ctx.effectTargets && ctx.deviceWidth && ctx.deviceHeight) {
    // The clip cuts the composite, so it goes on the parent's buffer, in the
    // group's own space.
    if (cmd.clip) {
      ctx.state.push({ transform: cmd.transform });
      try {
        enterGroupClip(ctx, cmd.clip);
      } finally {
        ctx.state.pop();
      }
    }
    drawGroupWithEffects(ctx, cmd, ctx.effectTargets, ctx.deviceWidth, ctx.deviceHeight, dispatch);
    if (cmd.clip) leaveClip(ctx);
    return;
  }
  // A staged run draws with the id live when it flushes, so an id frame
  // flushes wherever that id changes.
  const newId = ctx.ids !== undefined && cmd.pickId !== undefined && cmd.pickId !== ctx.state.pickId;
  if (newId) flushBatch(ctx);
  ctx.state.push({
    transform: cmd.transform,
    keepPaintFrame: cmd.keepPaintFrame,
    alpha: cmd.alpha,
    colorMatrix: cmd.colorMatrix,
    pickId: cmd.pickId,
  });
  if (cmd.clip) {
    try {
      enterGroupClip(ctx, cmd.clip);
    } catch (err) {
      ctx.state.pop();
      throw err;
    }
  }
  for (const child of cmd.children) dispatch(ctx, child);
  if (cmd.clip) leaveClip(ctx);
  if (newId) flushBatch(ctx);
  ctx.state.pop();
}

export { mat3, getMesh };
export type { DrawContext, ClipEntry, GlyphPaintKind } from './draw/drawContext';
export { setUniform } from './draw/customShader';
export { meshBatching, tryStageFill } from './draw/batch';
export { colorFolding } from './draw/foldColor';
export { flushBatch } from './draw/flushBatch';
export { pushClip, popClip } from './draw/clip';
export { OUTLINE_MIN_SCREEN_PX } from './draw/text';
