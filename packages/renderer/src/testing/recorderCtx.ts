/**
 * A `DrawContext` over a GL recorder, and readers for what the batch staged
 * into it. For tests that call the draw functions directly rather than going
 * through `WeaselRenderer.render`.
 */

import { onTestFinished } from 'vitest';
import { PATH_M as M, PATH_L as L, PATH_Z as Z } from '@weasel-js/geom';
import type { PolygonPath } from '@weasel-js/geom';
import { createGLRecorder, type GLCall } from './glRecorder';
import { recordedDraw } from './recordedVertices';
import { WeaselRenderer } from '../WeaselRenderer';
import { flushBatch, type DrawContext } from '../draw';
import { FLOATS_PER_VERTEX, TEX_SLOT_OFFSET } from '../drawBatch';
import { paintModeOf } from '../shaders/batchFill';
import { glProgramHandle } from '../gpu/webgl/GlProgram';
import { rendererParts } from '../rendererParts';

/**
 * Build a DrawContext backed by a GL recorder. Uses the renderer’s own frame resources. Call it
 * inside a test: the renderer is disposed when that test finishes.
 */
export function createRecorderCtx(): { ctx: DrawContext; calls: ReturnType<typeof createGLRecorder>['calls']; gl: ReturnType<typeof createGLRecorder>['gl'] } {
  const recorder = createGLRecorder();
  const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
  onTestFinished(() => r.dispose());
  const parts = rendererParts(r);
  r._pathFill();
  r._pathFillVColor();
  r._gradFill();
  r._patternFill();
  const batchBuilds = new Set<unknown>([glProgramHandle(r._batchFill())]);
  for (const matrices of [false, true]) {
    for (const hulls of [false, true]) {
      for (const area of [false, true]) {
        if (matrices || hulls || area) batchBuilds.add(glProgramHandle(parts.batchVariants.get(matrices, hulls, area)));
      }
    }
  }
  const ctx = parts.drawContext({
    programRegistry: new Map(),
    state: parts.groupState,
    widthCss: r._widthCss(),
    heightCss: r._heightCss(),
    clipDepth: 0,
    clipStack: [],
  });
  ctx.gpu.beginFrame();
  recorder.reset();
  RECORDINGS.set(ctx, { batchBuilds, calls: recorder.calls });
  return { ctx, calls: recorder.calls, gl: recorder.gl };
}

/** Each recorder context's batch builds, and its recorder's live log. */
const RECORDINGS = new WeakMap<DrawContext, { batchBuilds: ReadonlySet<unknown>; calls: readonly GLCall[] }>();

function recordingOf(ctx: DrawContext) {
  const recording = RECORDINGS.get(ctx);
  if (!recording) throw new Error('recorderCtx: this context was not built by createRecorderCtx.');
  return recording;
}

/** Whether `handle` is a build a batch run draws with: the default, or the
 *  variant a run with several matrices, hulls or small glyphs takes. */
export function isBatchBuild(ctx: DrawContext, handle: unknown): boolean {
  return recordingOf(ctx).batchBuilds.has(handle);
}

/**
 * Every vertex the batch staged this frame, concatenated, after draining
 * whatever run is still open.
 *
 * `dispatch` alone leaves a run staged — only a flush uploads it — so a test
 * reading geometry has to close the frame the way `render` would. An upload
 * counts when the first draw to read it is a batch build's.
 */
export function stagedVertices(ctx: DrawContext): Float32Array {
  flushBatch(ctx);
  const runs = recordingOf(ctx).calls.flatMap((call) => {
    const draw = recordedDraw(call);
    return draw && isBatchBuild(ctx, draw.program) ? draw.uploads : [];
  });
  const total = runs.reduce((n, r) => n + r.length, 0);
  const out = new Float32Array(total);
  let at = 0;
  for (const r of runs) { out.set(r, at); at += r.length; }
  return out;
}

/**
 * Which tiers painted, read off the staged vertices.
 *
 * One program draws everything now, so `useProgram` no longer names a tier and
 * the per-vertex paint mode is what does: 0 is solid geometry — a rect, a
 * tessellated glyph outline, a decoration rule — `GLYPH_MODE_MSDF` a glyph off
 * a baked atlas, `GLYPH_MODE_R8` one off the runtime canvas bake.
 */
export function paintModes(ctx: DrawContext): Set<number> {
  const verts = stagedVertices(ctx);
  const modes = new Set<number>();
  for (let i = 0; i < verts.length; i += FLOATS_PER_VERTEX) {
    modes.add(paintModeOf(verts[i + TEX_SLOT_OFFSET]));
  }
  return modes;
}

/** The `(x, y)` of every staged vertex carrying `mode`, in staging order. */
export function positionsOfMode(ctx: DrawContext, mode: number): number[] {
  const verts = stagedVertices(ctx);
  const out: number[] = [];
  for (let i = 0; i < verts.length; i += FLOATS_PER_VERTEX) {
    if (paintModeOf(verts[i + TEX_SLOT_OFFSET]) === mode) out.push(verts[i], verts[i + 1]);
  }
  return out;
}

/** A square notched at its bottom edge: not convex, so no CPU cut or shader
 *  hull can stand in for it, and the clip goes through the stencil. */
export const NOTCHED_CLIP: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([M, L, L, L, L, Z]),
  coords: new Float32Array([0, 0, 10, 0, 10, 10, 5, 5, 0, 10]),
  fillRule: 'nonzero',
};
