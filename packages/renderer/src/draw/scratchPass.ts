import type { Paint } from '@weasel-js/paint';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { GpuPassDesc, GpuRect, GpuTexture } from '../gpu/types';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { ScreenBox } from '../paintedBounds';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { drawTriangles } from './drawTriangles';
import { setProjAndModel } from './uniforms';
import { returnToRenderTarget } from './effects';
import { BATCH_MODEL } from './flushBatch';
import { bindPaintKind, paintDrawKind } from './paintBind';

const UNBLENDED = { blend: null } as const;

/** The unit square, stretched over the region a scratch paint covers. */
const UNIT_QUAD: Mesh = {
  vertices: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
};

interface ScratchPaint {
  texture: GpuTexture;
  /** Screen position → the texture coordinate the paint landed at there. */
  uvFromScreen: Float32Array;
}

/**
 * Render a registered kind's paint over `rect` (screen px) into the renderer's
 * scratch buffer, through the kind's own `bind` — so any kind that paints a
 * path paints this, with nothing asked of it beyond what a path asks.
 *
 * The region is snapped out to the device-pixel grid and clamped to the
 * window of the drawing buffer the target holds, so each texel is one device pixel of the target and a glyph
 * fragment reads its own. The kind sees the same transform, alpha and paint
 * space it would for a path here; only the projection differs, aimed at the
 * scratch buffer instead of the target. No clip and no scissor apply inside:
 * the glyphs that sample the result are drawn under both.
 *
 * A region larger than one texture is drawn in disjoint, scissored tiles.
 */
export function drawScratchPaint(
  ctx: DrawContext, fill: Paint, rect: ScreenBox, draw: (paint: ScratchPaint) => void,
): void {
  const scratch = ctx.paintScratch;
  if (!scratch || !paintDrawKind(fill.kind)?.bind) return;
  const { x: rx, y: ry } = deviceScaleOf(ctx);
  const deviceW = ctx.deviceWidth ?? Math.round(ctx.widthCss);
  const deviceH = ctx.deviceHeight ?? Math.round(ctx.heightCss);
  // The target's window: inside an effects buffer reaching past the drawing
  // buffer, glyphs there are drawn and need their paint too.
  const win = ctx.renderTarget?.window ?? { x: 0, y: 0, width: deviceW, height: deviceH };
  const px0 = Math.max(win.x, Math.floor(rect.minX * rx));
  const py0 = Math.max(win.y, Math.floor(rect.minY * ry));
  const px1 = Math.min(win.x + win.width, Math.ceil(rect.maxX * rx));
  const py1 = Math.min(win.y + win.height, Math.ceil(rect.maxY * ry));
  if (!(px1 > px0 && py1 > py0)) return;
  const maxSide = ctx.imageCache.maxTextureSide;
  const pass = ctx.renderTarget?.pass ?? ctx.canvasPass;
  const tiled = px1 - px0 > maxSide || py1 - py0 > maxSide;
  try {
    for (let y = py0; y < py1; y += maxSide) {
      for (let x = px0; x < px1; x += maxSide) {
        const tile = { x, y, width: Math.min(maxSide, px1 - x), height: Math.min(maxSide, py1 - y) };
        const drawPass = tiled && pass ? passForTile(pass, win, tile, !!ctx.renderTarget) : pass;
        if (drawPass === null) continue;
        const painted = renderPaintTile(ctx, fill, tile, rx, ry, drawPass);
        if (painted) draw(painted);
      }
    }
  } finally {
    if (tiled) returnToRenderTarget(ctx);
  }
}

function passForTile(pass: GpuPassDesc, win: GpuRect, tile: GpuRect, offscreen: boolean): GpuPassDesc | null {
  const originX = offscreen ? 0 : pass.viewport.x;
  const originY = offscreen ? 0 : pass.viewport.y;
  const x = originX + tile.x - win.x;
  const y = originY + win.y + win.height - tile.y - tile.height;
  const scissor = pass.scissor;
  const left = Math.max(x, scissor?.x ?? x);
  const bottom = Math.max(y, scissor?.y ?? y);
  const right = Math.min(x + tile.width, scissor ? scissor.x + scissor.width : Infinity);
  const top = Math.min(y + tile.height, scissor ? scissor.y + scissor.height : Infinity);
  if (right <= left || top <= bottom) return null;
  return { ...pass, clear: undefined, scissor: { x: left, y: bottom, width: right - left, height: top - bottom } };
}

function renderPaintTile(
  ctx: DrawContext, fill: Paint, tile: GpuRect, rx: number, ry: number, pass: GpuPassDesc | undefined,
): ScratchPaint | null {
  const { x: px0, y: py0, width: pw, height: ph } = tile;
  // The region in screen px, and the two matrices a kind's vertex stage
  // multiplies: the unit quad onto it, and it onto the whole of clip space.
  const x0 = px0 / rx, y0 = py0 / ry, w = pw / rx, h = ph / ry;
  const model = new Float32Array([w, 0, 0, 0, h, 0, x0, y0, 1]);
  const proj = new Float32Array([2 / w, 0, 0, 0, 2 / h, 0, -1 - (2 * x0) / w, -1 - (2 * y0) / h, 1]);

  const gpu = ctx.gpu;
  const target = ctx.paintScratch!.acquire(pw, ph);
  gpu.endPass();
  gpu.beginPass({ target: target.target, viewport: { x: 0, y: 0, width: pw, height: ph }, clear: { color: true } });

  const prog = bindPaintKind(ctx, fill, model, proj);
  if (prog) {
    const quad = ctx.meshCache.uploadRecurring(UNIT_QUAD);
    drawTriangles(ctx, prog, quad.geometry, UNIT_QUAD.indices.length, UNBLENDED);
  }

  gpu.endPass();
  if (pass) gpu.beginPass(pass);
  if (!prog) return null;
  return {
    texture: target.target.color!,
    uvFromScreen: new Float32Array([
      rx / target.width, 0, 0,
      0, ry / target.height, 0,
      -px0 / target.width, -py0 / target.height, 1,
    ]),
  };
}

/** Bind the glyph program to sample `painted` as its paint. */
export function bindScratchPaint(ctx: DrawContext, prog: ShaderProgram, painted: ScratchPaint): ShaderProgram {
  setProjAndModel(ctx, prog, BATCH_MODEL);
  prog.set('u_worldInv', 'mat3', painted.uvFromScreen);
  prog.setTexture('u_sampler', painted.texture);
  return prog;
}
