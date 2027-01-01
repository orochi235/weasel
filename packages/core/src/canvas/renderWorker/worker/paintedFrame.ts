/**
 * A render worker's painting and its record of the last frame that painted: every read of a frame (an id read of a
 * tiled frame, a color sample) draws that record again through one {@link replayFrame}, so each sees the frame as it
 * was painted, and answers nothing once a later frame took inputs and failed to paint.
 */
import { paintedIdOptions } from '../../pixelReads/paintedIdOptions';
import { holdImageBitmaps, viewToMat3, type DrawCommand, type IdBuffer, type WeaselRenderer } from '@weasel-js/renderer';
import type { AnyNode, AnyScene } from '../../../core/scene/anyScene';
import type { View } from '../../../core/viewport/view';
import type { SceneViewDrawOne } from '../../shapeTrait/nodeShapeTypes';
import type { PaintBoundsFn } from '../../nodeDraw/paintCull';
import type { PaintOverrides } from '../../nodeDraw/paintOverrides';
import { buildSceneViewCommands } from '../../sceneView/sceneViewRender';
import type { SceneViewTiles, TiledViewLayers } from '../../sceneView/sceneViewTiles';
import { frameTileHost, tileHostOf } from '../../sceneView/tileHosts';
import { readingLodState, type LodState } from '../../lod/lodState';
import type { FrameInputs, ToWorker, WorkerFrameTiming } from '../wire/protocol';
import { documentLayers, type SceneSampler } from './sampleScene';

export interface Painting {
  renderer: WeaselRenderer;
  canvas: OffscreenCanvas;
  /** `null` until the first frame names one. */
  view: View | null;
  /** The last frame that painted, `null` before one has. */
  last: PaintedFrame | null;
  /** A write or context loss invalidated the pixels of the last frame. Only a completed paint clears it. */
  cleared: boolean;
  tiles: SceneViewTiles;
  /** What this view drew each node as last frame. */
  lodState: LodState;
  sceneEpoch?: number;
  size: { width: number; height: number; dpr: number };
  inputs: Required<Pick<FrameInputs, 'layers' | 'cull' | 'lod' | 'reducedMotion' | 'tiles' | 'tileBudget' | 'ghosts' | 'selected'>> & { extraCommands: FrameInputs['extraCommands'] };
}

/** What the last frame that painted drew, for a read of it: its view, density and inputs. The scene it walked is the
 *  worker's copy, not copied per frame, so a frame that takes its inputs and then does not paint moves past it. */
export interface PaintedFrame {
  view: View;
  size: { width: number; height: number; dpr: number };
  inputs: Pick<Painting['inputs'], 'layers' | 'cull' | 'lod' | 'reducedMotion' | 'extraCommands' | 'ghosts' | 'selected'>;
  /** An untiled frame's commands, as an id read draws them. A tiled frame's pixels carry no ids for the layers from
   *  tiles, so a read replays it, once, into `replayed`. */
  commands?: DrawCommand[];
  replayed?: DrawCommand[];
  releaseBitmaps?: () => void;
  /** A frame has taken inputs since and not painted: the scene, its alphas and its rungs are newer than these pixels,
   *  so nothing can draw them again. */
  movedPast: boolean;
}

/** Replace the frame record and release the lifetime of its commands. */
export function recordPaintedFrame(painting: Painting, next: PaintedFrame | null): void {
  painting.last?.releaseBitmaps?.();
  painting.last = next;
  if (next?.commands) next.releaseBitmaps = holdImageBitmaps();
}

/** How a frame's nodes are drawn, the parts that are code. */
export interface FrameHow {
  drawOne: SceneViewDrawOne<unknown, string, unknown>;
  paintBounds: PaintBoundsFn<AnyNode, unknown> | undefined;
  alphaFor: ((id: string) => number) | undefined;
  overrides: PaintOverrides;
}

/** `frame` drawn again over `scene`: at its own density, view and inputs, `lodState` read and never written, each node
 *  at the rung it was and a change of rung as far along as it was. `forSample` leaves out the extra commands and the
 *  annotation layers, which are not the document. */
function replayFrame(scene: AnyScene, frame: PaintedFrame, lodState: LodState, how: FrameHow, forSample: boolean): DrawCommand[] {
  // As `paint` sets it: two hosts in one worker may paint at two densities.
  (globalThis as { devicePixelRatio?: number }).devicePixelRatio = frame.size.dpr;
  const { layers, cull, lod, extraCommands, selected } = frame.inputs;
  return buildSceneViewCommands(
    scene, frame.view, how.drawOne, forSample ? undefined : extraCommands ?? undefined, how.alphaFor,
    forSample ? documentLayers(scene, layers) : layers, how.overrides,
    cull ? { ...frame.size, paintBounds: how.paintBounds } : undefined, frame.size.dpr, frame.view,
    { state: readingLodState(lodState), selected, ...(lod ? { options: lod } : {}) },
  );
}

/** Paint `scene` into `painting` when it can: `null` when it has no view yet or its context is lost, else whether its
 *  tiles or a change of rung under way want another frame. */
export function paintNow(painting: Painting, scene: AnyScene, how: FrameHow, timed?: true): { owes: boolean; timing?: WorkerFrameTiming } | null {
  const { renderer, view } = painting;
  if (!view || renderer.isContextLost()) return null;
  // Less than the page asked for where the canvas is too large for the GPU.
  const size = painting.size = { ...painting.size, dpr: renderer.dpr };
  // `defaultDrawOne` reads the density it paints at here, as it reads `window`'s on the page.
  (globalThis as { devicePixelRatio?: number }).devicePixelRatio = size.dpr;
  return paintScene(painting, scene, view, how, timed);
}

/** Draw `scene` under `view` into `painting`, its tiled layers from tiles, and record it as the last frame once it has
 *  painted. Answers whether those tiles, or a change of rung under way, want another frame. */
function paintScene(painting: Painting, scene: AnyScene, view: View, how: FrameHow, timed?: true): { owes: boolean; timing?: WorkerFrameTiming } {
  const { renderer, size } = painting;
  const { layers, cull, extraCommands, tiles, tileBudget, selected } = painting.inputs;
  const lod = painting.inputs.lod ?? undefined;
  const now = performance.now();
  const build = (tiled?: TiledViewLayers) => buildSceneViewCommands(
    scene, view, how.drawOne, extraCommands ?? undefined, how.alphaFor, layers, how.overrides,
    cull ? { ...size, paintBounds: how.paintBounds } : undefined, size.dpr, view,
    { state: painting.lodState, selected, clock: { now, reducedMotion: () => painting.inputs.reducedMotion }, ...(lod ? { options: lod } : {}) },
    tiled && { layers: tiled, size },
  );
  const host = tiles ? frameTileHost(renderer, Object.values(tiles).map((t) => ({ tiles: t })), tileBudget ?? undefined) : tileHostOf(renderer);
  const beforeBuild = timed ? performance.now() : 0;
  const { commands, beforeDispatch } = renderer.withImageReads(() => {
    let commands: DrawCommand[];
    try {
      commands = build(host && tiles ? painting.tiles.frame(host, tiles, { scene, ...how, ...(lod ? { lod } : {}) }) : undefined);
    } catch (e) {
      // The retry bakes with a whole budget, and the layers this build never reached keep their tiles.
      host?.abandonFrame?.();
      throw e;
    }
    host?.endFrame();
    painting.cleared = true;
    recordPaintedFrame(painting, null);
    const beforeDispatch = timed ? performance.now() : 0;
    const spans = timed ? [{ id: 'scene', start: 0, end: commands.length }] : undefined;
    renderer.render(commands, viewToMat3(view), spans ? { spans } : undefined);
    return { commands, beforeDispatch };
  });
  const timing = timed ? {
    buildMs: beforeDispatch - beforeBuild,
    dispatchMs: performance.now() - beforeDispatch,
    drawCalls: renderer.lastFrameStats().drawCalls,
  } : undefined;
  const { reducedMotion, ghosts } = painting.inputs;
  recordPaintedFrame(painting, {
    view, size: { ...size }, inputs: { layers, cull, lod: painting.inputs.lod, reducedMotion, extraCommands, ghosts, selected },
    ...(host && tiles ? {} : { commands }), movedPast: false,
  });
  painting.cleared = false;
  return { owes: (host?.owesFrame() ?? false) || painting.lodState.fading!(), timing };
}

/** The frame `painting`'s canvas shows: the last that painted, or `null` before one has, while the context is lost, or
 *  after a canvas write failed to finish or the context was lost. Every read of the canvas (a
 *  snapshot, an id read, a color sample) answers for this frame or for nothing. */
export function shownFrame(painting: Painting | null): PaintedFrame | null {
  if (!painting?.last || painting.cleared || painting.renderer.isContextLost()) return null;
  return painting.last;
}

/** The ids of the last frame that painted where `msg` asks: `null` when the canvas shows none, or a tiled frame
 *  cannot be drawn again. */
export function readFrameIds(painting: Painting | null, scene: AnyScene | null, how: FrameHow, msg: Extract<ToWorker, { type: 'readIds' }>): IdBuffer | null {
  const last = shownFrame(painting);
  if (!painting || !last) return null;
  // An untiled frame's commands are its own; a replay draws the scene again, which a frame since may have moved.
  let commands = last.commands;
  if (!commands) {
    if (last.movedPast || !scene) return null;
    if (!last.replayed) {
      last.replayed = replayFrame(scene, last, painting.lodState, how, false);
      last.releaseBitmaps = holdImageBitmaps();
    }
    commands = last.replayed;
  }
  return painting.renderer.renderIds(commands, viewToMat3(last.view), paintedIdOptions(msg.rect, {
    minAlpha: msg.minAlpha, exclude: msg.exclude ? new Set(msg.exclude) : undefined,
  }));
}

/** The document's color where `msg` asks, drawn again as `painting`'s last frame had it, the nodes that frame hid for
 *  the page to ghost (its `ghosts`) where the scene holds them, at their committed alphas. `null` once that frame
 *  cannot be drawn again. */
export function sampleFrame(
  painting: Painting | null, scene: AnyScene | null, sampler: SceneSampler,
  how: FrameHow & { alphaFor: (id: string) => number }, msg: Extract<ToWorker, { type: 'sample' }>,
): Uint8ClampedArray | null {
  const last = shownFrame(painting);
  if (!painting || !last || last.movedPast || !scene) return null;
  const own = new Map(last.inputs.ghosts ?? []);
  const frameHow: FrameHow = { ...how, alphaFor: (id) => own.get(id) ?? how.alphaFor(id) };
  return sampler.sample(scene, {
    view: last.view, size: last.size, build: (reading) => replayFrame(reading, last, painting.lodState, frameHow, true),
  }, msg.point, new Set(own.keys()));
}
