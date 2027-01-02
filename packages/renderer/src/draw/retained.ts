import type { DrawCommand, GroupDrawCommand } from '../DrawCommand';
import { compositeProgramId } from '../effects/composite';
import { isOwnComposite, readsBackdrop } from '../effects/compositeOp';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';
import type { RetainedClip, RetainedKey } from '../retain/retainedKey';
import { boxWithin, contentBox } from '../retain/contentBounds';
import { boxTree, cullToTile } from '../retain/tileCull';
import { holdsSurfaceVertex } from '../retain/surfaceVertex';
import { movesWithView } from '../retain/movesWithView';
import { latestTextRefillIn } from '../textBounds';
import { holdsRawFragShader } from '../paintedBounds';
import { deviceScaleFor } from '../deviceScale';
import { RetainedSources } from '../retain/RetainedSources';
import type { RetainedDraw, RetainedPixels } from '../retain/RetainedSurfaces';
import type { DrawContext } from './drawContext';
import { compositeOver, insideBuffer, returnToRenderTarget, windowProjection } from './effects';
import type { GpuTarget } from '../gpu/types';
import { clipForReplay, enterGroupClip } from './clip';
import { flushBatch } from './flushBatch';
import { createPart } from '@weasel-js/registry';

type Dispatch = (ctx: DrawContext, cmd: DrawCommand) => void;

const COMPOSITE_AS_DRAWN = { alpha: 1, colorMatrix: IDENTITY_COLOR_MATRIX };

/** How many retained draws are under way on a context: they share the scratch buffer, so one cannot be drawn inside
 *  another, however many render targets (a group's effects buffer) lie between them. */
const drawingRetained = createPart((_ctx: DrawContext) => ({ depth: 0 }));

/**
 * Draw a group carrying `retain` from the pixels it left last time, drawing
 * them again first if anything they were drawn under has moved. `false` when
 * no surface can stand in for it here, and the caller draws it as an ordinary
 * group.
 *
 * Inside, the group draws under everything it would on the canvas — the
 * transform, alpha and color matrix of the stack above it, and every clip
 * enclosing it — into a cleared multisampled buffer, so source-over makes
 * compositing the result the same as drawing it in place. The clips go inside
 * rather than on the composite because an edge of a clip and an edge of the
 * content crossing one pixel cover its samples together: clip the resolved
 * pixel instead and that pixel comes out as much as 30 levels off.
 *
 * The surface covers only the device pixels the group can paint
 * (`contentBounds`), drawn under the canvas's own projection through a
 * viewport offset by each tile's corner, and composited as a quad over that
 * rect alone. A group that owns a surface of its own draws it, effects
 * and all, into the retained one. Inside a group's effects buffer it composites
 * into that buffer instead, at the same offset.
 *
 * On the default framebuffer, a group whose pixels move with its transform
 * (`movesWithView`) may be composited from a surface drawn before a pan,
 * moved; `RetainedSurfaces.lookup` decides when.
 */
export function drawRetainedGroup(
  ctx: DrawContext, cmd: GroupDrawCommand, ownsSurface: boolean, dispatch: Dispatch,
): boolean {
  const store = ctx.retained;
  const width = ctx.deviceWidth;
  const height = ctx.deviceHeight;
  if (!store || !width || !height) return false;
  const inScratch = drawingRetained(ctx).depth > 0;
  // A shader reading raw gl_FragCoord would restart its pattern at each tile of the surface.
  if (inScratch || isOwnComposite(cmd.composite) || readsBackdrop(cmd.children) ||
    holdsRawFragShader(cmd.children, ctx.drawnProgramSource, ctx.drawnProgramEpoch) ||
    holdsSurfaceVertex(cmd.children, ownsSurface, ctx.drawnProgramSource, ctx.drawnProgramEpoch)) {
    store.decline();
    return false;
  }
  const id = cmd.retain!;

  ctx.state.push({ transform: cmd.transform, keepPaintFrame: cmd.keepPaintFrame, alpha: cmd.alpha, colorMatrix: cmd.colorMatrix });
  let pixels: RetainedPixels;
  try {
    const clips: RetainedClip[] = ctx.clipStack.map(({ path, transform }) => ({ path, transform }));
    if (cmd.clip) clips.push({ path: cmd.clip, transform: ctx.state.transform });
    const key: RetainedKey = {
      children: cmd.children,
      textRefill: latestTextRefillIn(cmd.children),
      transform: ctx.state.transform,
      paintFrame: ctx.state.paintFrame === ctx.state.transform ? undefined : ctx.state.paintFrame,
      alpha: ctx.state.alpha,
      colorMatrix: ctx.state.colorMatrix,
      viewMatrix: ctx.viewMatrix,
      screenMatrix: ctx.screenMatrix,
      clips,
      effects: cmd.effects,
      isolate: cmd.isolate === true,
      window: ctx.renderTarget?.window,
    };
    // A buffer a group's effects draw in is single-sampled, and so is a
    // surface standing in for drawing into it.
    const multisample = !ctx.renderTarget;
    // A group that owns a surface draws it inside this one, under the stack
    // and clips just pushed: its own buffer composites with what it owes.
    const drawn = ownsSurface ? [{ kind: 'group' as const, effects: cmd.effects, isolate: cmd.isolate, children: cmd.children }] : cmd.children;
    const scale = deviceScaleFor(width, height, ctx.widthCss, ctx.heightCss);
    const pans = multisample && movesWithView(drawn, ctx.viewMatrix !== undefined);
    const found = store.lookup(id, width, height, key, multisample, pans ? scale : undefined);
    if (found.kind === 'through') {
      return false;
    }
    if (found.kind === 'kept') {
      pixels = found.pixels;
      const { rect, texture } = pixels;
      const window = key.window;
      const x = window?.x ?? 0, y = window?.y ?? 0;
      if (!texture || rect.x >= x + (window?.width ?? width) || rect.y >= y + (window?.height ?? height)
        || rect.x + rect.width <= x || rect.y + rect.height <= y) return true;
      found.sources.forEach((source, size) => ctx.imageCache.noteDrawn(source, size));
      found.sources.requestPatternSizes();
    } else {
      // Inside an effects buffer, what it holds, which may reach past the
      // drawing buffer: a blur there reads what lies just past the edge.
      const window = key.window ?? found.window;
      const replay = ctx.clipStack.map((entry) => clipForReplay(ctx, entry.path, entry.transform, entry));
      if (cmd.clip) replay.push(clipForReplay(ctx, cmd.clip, ctx.state.transform));
      const box = contentBox(drawn, ctx.state.transform, replay, scale, ctx.drawnProgramSource);
      const draw = store.reserve(id, width, height, boxWithin(box, window), multisample, pans ? { box, window } : undefined);
      if (!draw) return false;
      // Staged geometry belongs to the buffer underneath.
      flushBatch(ctx);
      const sources = new RetainedSources();
      if (draw.target) drawInto(ctx, drawn, replay, draw.target, draw, dispatch, sources);
      pixels = draw.commit(key, sources);
    }
  } finally {
    ctx.state.pop();
  }

  const { texture, rect } = pixels;
  if (!texture) return true;
  flushBatch(ctx);
  const composite = ctx.ensureProgram?.(compositeProgramId()) ?? null;
  // The clips were drawn inside: the composite tests none.
  if (composite) compositeOver(ctx, composite, texture, rect, COMPOSITE_AS_DRAWN);
  return true;
}

/** Draw `children` into `draw.rect` of the surface, a tile at a time: each
 *  into the bottom-left of the scratch buffer `scratch`, under the group stack
 *  as it stands and inside `clips`, then resolved into its place, gathering
 *  the images drawn into `sources`. A command
 *  whose bounds miss a tile, at any depth, is not dispatched for it. */
function drawInto(
  ctx: DrawContext, children: readonly DrawCommand[], clips: readonly RetainedClip[],
  scratch: GpuTarget, draw: RetainedDraw, dispatch: Dispatch, sources: RetainedSources,
): void {
  const gpu = ctx.gpu;
  const width = ctx.deviceWidth!;
  const height = ctx.deviceHeight!;
  const { rect, tiles } = draw;
  const parentTarget = ctx.renderTarget ?? null;
  const parentClipDepth = ctx.clipDepth;
  const parentClipStack = ctx.clipStack;
  const parentBatchClip = ctx.drawBatch.clip;
  const parentProjection = ctx.projection;
  const parentSources = ctx.retainedSources;
  ctx.retainedSources = sources;
  const scale = deviceScaleFor(width, height, ctx.widthCss, ctx.heightCss);
  const tree = tiles.length > 1 ? boxTree(children, ctx.state.transform, scale, ctx.drawnProgramSource) : null;

  // Inside the buffer, the frame's own projection; reaching past it, one aimed
  // at the whole surface. Either way every tile shares it, its viewport slid
  // whole pixels so the tile's corner lands on the scratch buffer's: a
  // projection per tile rounds differently and moves edges at the seams
  // (`retained.tiles.browser.test.ts`). The slide reaches past the target, so
  // a WebGPU backend has to fold it into the clip position instead.
  const inside = insideBuffer(rect, width, height);
  ctx.projection = inside ? undefined : windowProjection(rect, scale);

  const drawing = drawingRetained(ctx);
  drawing.depth++;
  try {
    gpu.endPass();
    for (const tile of tiles) {
      const bottom = tile.y + tile.height;
      const viewport = inside
        ? { x: -tile.x, y: bottom - height, width, height }
        : { x: rect.x - tile.x, y: bottom - rect.y - rect.height, width: rect.width, height: rect.height };
      const pass = { target: scratch, viewport, scissor: { x: 0, y: 0, width: tile.width, height: tile.height } };
      ctx.renderTarget = { pass, fragOrigin: [-tile.x, bottom - height] as const, window: tile };
      ctx.clipDepth = 0;
      ctx.clipStack = [];
      ctx.drawBatch.clip = null;

      gpu.beginPass({ ...pass, clear: { color: true, stencil: true } });
      for (const clip of clips) enterGroupClip(ctx, clip.path, clip.transform);
      for (const child of tree ? cullToTile(tree, tile) : children) dispatch(ctx, child);
      flushBatch(ctx);
      gpu.endPass();
      draw.resolve(tile);
    }
  } finally {
    drawing.depth--;
    ctx.drawBatch.reset();
    ctx.batchState = undefined;
    ctx.clipDepth = parentClipDepth;
    ctx.clipStack = parentClipStack;
    ctx.drawBatch.clip = parentBatchClip;
    ctx.projection = parentProjection;
    ctx.renderTarget = parentTarget;
    ctx.retainedSources = parentSources;
    returnToRenderTarget(ctx);
  }
}
