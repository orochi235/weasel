import { mat3, type Rect } from '@weasel-js/geom';
import {
  commandsBounds,
  type DrawCommand,
  type GroupDrawCommand,
  isOwnComposite,
  leavesUncovered,
  type PathDrawCommand,
  readsBackdrop,
  type ShaderDrawCommand,
} from '@weasel-js/renderer';
import { composeMatrix, splitFade } from './color';
import { ContentStream } from './content';
import { type DrawState, fromFrame, type PageCtx, pageFlip, skip, writeCommands } from './drawCommands';
import { fitsPixels, RASTER_SCALE, writeRaster } from './images';
import { num } from './num';
import { name } from './objects';
import { fillPathOps } from './pathOps';
import { drop, pageThrough } from './replay';
import { PageResources } from './resources';
import type { RasterPixels } from './writePdf';

/** The renderer clips through the fill mesh, so a clip covers what a fill of its path would. */
function setClip(ctx: PageCtx, clip: NonNullable<GroupDrawCommand['clip']>): void {
  ctx.out.op(fillPathOps(ctx.out, clip) ? 'W*' : 'W');
  ctx.out.op('n');
}

function compositeName(op: NonNullable<GroupDrawCommand['composite']>): string {
  return typeof op === 'string' ? op : `${op.source}/${op.destination}`;
}

/**
 * Hands `commands` (already in the page's frame) to the raster hook and draws what comes back over `box`.
 * `unhooked` is the skip reported when there is no hook. `paper` paints the box white first, for a raster
 * that replaces what was drawn there rather than joining it. Answers whether the stream holds all there is to
 * draw: one that does not has said so.
 */
async function drawRaster(
  ctx: PageCtx,
  commands: readonly DrawCommand[],
  box: Rect,
  state: DrawState,
  reason: string,
  unhooked = reason,
  paper = false,
): Promise<boolean> {
  const lost = (detail: string) => {
    skip(ctx, detail);
    return false;
  };
  const hook = ctx.opts.rasterize;
  if (!hook) return lost(unhooked);
  // Only a leaf's own frame has no inverse, and nothing in one covers any area.
  const inverse = mat3.invert(state.frame);
  if (!inverse || box.width <= 0 || box.height <= 0) return true;
  let px: RasterPixels;
  try {
    px = await hook(commands, box, RASTER_SCALE, ctx.view);
  } catch (err) {
    return lost(`${reason} raster failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!fitsPixels(px)) return lost(`${reason} raster has the wrong number of pixels`);
  const { out } = ctx;
  out.op('q');
  out.op('cm', ...mat3.toAffine(inverse));
  if (paper) {
    out.op('rg', 1, 1, 1);
    out.op('re', box.x, box.y, box.width, box.height);
    out.op('f');
  }
  writeRaster(ctx, px, box);
  out.op('Q');
  return true;
}

/**
 * `cmd` as it stands under every group around it, for the renderer to draw: it alone knows where in the
 * drawing their transform, alpha, and color matrix apply. The stream has already set their clips.
 */
function underGroups(cmd: DrawCommand, state: DrawState): GroupDrawCommand {
  const { transform, paintFrame, alpha, colorMatrix } = state;
  // Checked here, as nothing of a raster's commands is written as a number.
  for (const n of [...transform, alpha, ...(colorMatrix ?? [])]) num(n);
  const style = { alpha, ...(colorMatrix ? { colorMatrix } : {}) };
  const inverse = paintFrame && mat3.invert(paintFrame);
  if (paintFrame && inverse) {
    return {
      kind: 'group', transform: paintFrame, ...style,
      children: [{ kind: 'group', transform: mat3.multiply(inverse, transform), keepPaintFrame: true, children: [cmd] }],
    };
  }
  return { kind: 'group', transform, ...style, children: [cmd] };
}

/** Draws `cmd` through the raster hook, over all it can paint. Answers whether it did. */
export function rasterCommand(ctx: PageCtx, cmd: DrawCommand, state: DrawState, reason: string, unhooked = reason): Promise<boolean> {
  const whole = underGroups(cmd, state);
  return drawRaster(ctx, [whole], commandsBounds([whole], mat3.identity(), ctx, RASTER_SCALE), state, reason, unhooked);
}

export async function writeShader(ctx: PageCtx, cmd: ShaderDrawCommand, state: DrawState): Promise<void> {
  if (!await rasterCommand(ctx, cmd, state, 'shader')) drop(ctx);
}

/** A fill only the renderer can draw, rasterized on its own. */
export function rasterFill(ctx: PageCtx, cmd: PathDrawCommand, state: DrawState, reason: string): Promise<boolean> {
  return rasterCommand(ctx, { ...cmd, stroke: undefined }, state, reason, `${reason} needs a raster`);
}

/** A group, drawn whole by the renderer. */
async function rasterGroup(ctx: PageCtx, cmd: GroupDrawCommand, state: DrawState, reason: string): Promise<void> {
  if (!await rasterCommand(ctx, cmd, state, reason)) drop(ctx);
}

/**
 * A composite PDF has no operator for, drawn by the renderer onto the page beneath it and placed over
 * what it changes: the group's bounds, or the whole page for an operator that clears what the group
 * leaves empty. The page so far is under every enclosing group, so the raster is placed as it comes.
 */
async function compositeGroup(ctx: PageCtx, cmd: GroupDrawCommand, state: DrawState): Promise<void> {
  const composite = cmd.composite!;
  const box = leavesUncovered(composite)
    ? commandsBounds([underGroups(cmd, state)], mat3.identity(), ctx, RASTER_SCALE)
    : { x: 0, y: 0, width: ctx.width, height: ctx.height };
  const reason = `composite ${compositeName(composite)}`;
  if (!await drawRaster(ctx, pageThrough(ctx.trail, ctx.dropped), box, state, reason, reason, true)) drop(ctx);
}

/**
 * The children in a form of their own, so a group's alpha lands on the finished surface. The form is
 * drawn from the page's default space, which is what a tiling pattern's matrix inside it is relative to.
 */
async function isolatedGroup(ctx: PageCtx, cmd: GroupDrawCommand, state: DrawState, inner: DrawState): Promise<void> {
  const flip = pageFlip(ctx);
  const toPage = mat3.multiply(flip, state.frame);
  const fromPage = mat3.invert(toPage);
  if (!fromPage) return;
  const sub: PageCtx = { ...ctx, out: new ContentStream(), resources: new PageResources() };
  sub.out.op('cm', ...mat3.toAffine(mat3.multiply(flip, inner.frame)));
  if (cmd.clip) setClip(sub, cmd.clip);
  await writeCommands(sub, cmd.children, { ...inner, alpha: 1 }, cmd);

  const form = ctx.objects.alloc();
  ctx.objects.streamDeflated(
    form,
    {
      Type: name('XObject'),
      Subtype: name('Form'),
      BBox: [0, 0, ctx.width, ctx.height],
      Group: { Type: name('Group'), S: name('Transparency'), I: true },
      Resources: sub.resources.dict(),
    },
    sub.out.bytes(),
  );
  const { out } = ctx;
  out.op('q');
  out.op('cm', ...mat3.toAffine(fromPage));
  if (inner.alpha !== 1) out.op('gs', `/${ctx.resources.extGState(inner.alpha, inner.alpha)}`);
  out.op('Do', `/${ctx.resources.xobject(form)}`);
  out.op('Q');
}

/** `cmd`'s children's state. */
function stateInside(cmd: GroupDrawCommand, state: DrawState): DrawState {
  const transform = cmd.transform ? mat3.multiply(state.transform, cmd.transform) : state.transform;
  return {
    transform,
    paintFrame: cmd.keepPaintFrame ? state.paintFrame ?? state.transform
      : cmd.transform ? undefined : state.paintFrame,
    frame: cmd.transform && mat3.invert(transform) ? transform : state.frame,
    alpha: state.alpha * (cmd.alpha ?? 1),
    colorMatrix: composeMatrix(state.colorMatrix, cmd.colorMatrix),
  };
}

export async function writeGroup(ctx: PageCtx, cmd: GroupDrawCommand, state: DrawState): Promise<void> {
  // Not every way a group is drawn writes these as numbers.
  for (const n of [...(cmd.transform ?? []), cmd.alpha ?? 1, ...(cmd.colorMatrix ?? [])]) num(n);
  const hooked = ctx.opts.rasterize !== undefined;
  if (cmd.composite && isOwnComposite(cmd.composite)) {
    if (hooked) return compositeGroup(ctx, cmd, state);
    skip(ctx, `composite ${compositeName(cmd.composite)} drawn as source-over`);
  }
  if (cmd.effects?.length) return rasterGroup(ctx, cmd, state, 'effects');
  // A form has no paper to put a raster on, so the whole isolated surface is drawn by the renderer.
  if (cmd.isolate && hooked && readsBackdrop(cmd.children)) return rasterGroup(ctx, cmd, state, 'composite');
  const inner = stateInside(cmd, state);
  if (cmd.isolate) {
    // The renderer puts the finished surface through the matrix, and a form can only fade its own.
    const fade = splitFade(inner.colorMatrix);
    if (fade) {
      inner.colorMatrix = fade.colorMatrix;
      inner.alpha *= fade.alpha;
    } else if (hooked) return rasterGroup(ctx, cmd, state, 'color matrix');
    else skip(ctx, 'isolated group color matrix applied to its children, not to what they draw together');
  }
  // A clip flattened to no area leaves nothing to draw.
  if (cmd.clip && !mat3.invert(inner.transform)) return;
  if (cmd.isolate) return isolatedGroup(ctx, cmd, state, inner);
  const { out } = ctx;
  out.op('q');
  if (inner.frame !== state.frame) {
    out.op('cm', ...mat3.toAffine(state.frame === state.transform ? cmd.transform! : fromFrame(state, inner.frame)));
  }
  if (cmd.clip) setClip(ctx, cmd.clip);
  await writeCommands(ctx, cmd.children, inner, cmd);
  out.op('Q');
}
