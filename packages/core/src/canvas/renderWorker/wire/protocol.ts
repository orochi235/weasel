/**
 * The messages between a page and its render worker. Nothing here is consumer surface: a page
 * speaks it through `startSceneRenderWorker`, a worker through `serveSceneRender`.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import type { SerializedNode, SerializedScene } from '../../../core/scene/types';
import type { View } from '../../../core/viewport/view';
import type { IdBuffer, ImageRasterSize } from '@weasel-js/renderer';
import type { Rect } from '@weasel-js/geom';
import type { LodOptions } from '../../lod/lodWalk';
import type { TileBudgetOptions, WorkerTileOptions } from '../../../core/layers/tiles';

/** A node as it crosses: its saved form, function fields as registry keys. */
export type WireNode = SerializedNode<unknown, string, unknown>;

/** What changed in the scene since the last frame. `reset` replaces the worker's copy whole;
 *  otherwise `nodes` holds every node added or changed, in tree preorder, `removed` the ids
 *  gone, and `order` the whole preorder whenever it moved. */
export interface SceneDelta {
  reset?: SerializedScene<unknown, string, unknown>;
  nodes?: WireNode[];
  removed?: string[];
  order?: string[];
  /** The page's `scenePickIds` number of each node the worker has not been told one for, so its
   *  id frames name nodes as the page does. */
  pickIds?: [string, number][];
}

/** One pose override as it crosses. `data` is what the override's function answered for the
 *  node's stored data, present when the override has one. */
export interface WireOverride {
  id: string;
  pose?: unknown;
  alpha?: number;
  hidden?: boolean;
  path?: unknown;
  shows?: boolean;
  data?: unknown;
}

/** A node the overrides propose as it crosses, with its place among its siblings; sent whenever `overrides` is. */
export type WireProposed = WireNode & { index?: number };

/** A container's scroll offset as it crosses. */
export interface WireScroll {
  id: string;
  x: number;
  y: number;
  z?: number;
}

/** A call on the worker's animator, made on the page. `play` runs the program the worker module
 *  registered under `key`; `id` names what it started, for the calls on that one. */
export type AnimationOp =
  | { op: 'play'; id: number; key: string; params?: unknown }
  | { op: 'cancel' | 'pause' | 'resume'; id: number }
  | { op: 'scale'; id: number; scale: number }
  | { op: 'cancelKey' | 'pauseKey' | 'resumeKey'; key: string }
  | { op: 'cancelAll' | 'pauseAll' | 'resumeAll' }
  | { op: 'scaleAll'; scale: number };

/** Where the worker's animator stands this frame: the page's frame time, or a page clock's
 *  position and rate, which it follows backward as well as forward. */
export type FrameTime = { time: number } | { elapsed: number; rate: number };

/** An animator call as it crosses: numbered in the order the page made it, and stamped with the time it was made,
 *  which the worker's animator reaches before applying it. `resumed`: the page's frames came back at `at` after time
 *  nobody saw, which the animator does not count. The page sends each again with every frame until a `drawn` says
 *  the worker took it in, and the worker skips a number it already took. */
export type WireAnimation = { n: number; at: FrameTime } & ({ op: AnimationOp } | { resumed: true });

/** What one frame cost a render worker, in CPU milliseconds on its own thread. */
export interface WorkerFrameTiming {
  /** Building the layers' draw commands. */
  buildMs: number;
  /** Dispatching them to the renderer. */
  dispatchMs: number;
  drawCalls: number;
}

/** Everything a frame reads beside the scene, each field present only when it changed. */
export interface FrameInputs {
  view?: View;
  timed?: true;
  /** Identity of a replacement scene, carried with its reset and any retries. */
  sceneEpoch?: number;
  size?: { width: number; height: number; dpr: number };
  layers?: { layerVisibility?: Record<string, boolean>; layerOrder?: readonly string[] };
  cull?: boolean;
  /** Level of detail for the scene's groups; `null` turns it off. */
  lod?: LodOptions | null;
  /** The selection read by level-of-detail rungs. An empty list clears it. */
  selected?: readonly string[];
  /** Whether the page's reader asks for reduced motion, which a worker cannot ask. */
  reducedMotion?: boolean;
  /** The scene layers the worker keeps as tiles, by id; `null` tiles none. Sent when they change: of the tiles
   *  themselves nothing crosses but the `dirty` that asks for the frame that bakes more. */
  tiles?: Record<string, WorkerTileOptions> | null;
  tileBudget?: TileBudgetOptions | null;
  /** `null` clears them. */
  extraCommands?: DrawCommand[] | null;
  /** Every scrolled container, whenever any scroll changed. */
  scroll?: WireScroll[];
  /** Each node whose `alphaFor` changed, with its new alpha; an alpha of 1 drops the entry. */
  alpha?: [string, number][];
  /** The nodes the page hides from this frame to paint their ghosts itself, each with the alpha it has as committed,
   *  which a color sample of the frame reads it at; `null` for none. Sent when they change. */
  ghosts?: [string, number][] | null;
  /** Sent every frame. */
  at?: FrameTime;
  /** Every animator call the worker has not said it took, oldest first. */
  animations?: WireAnimation[];
}

export type ToWorker =
  /** `baseURI`: the page document's, which a relative raster `src` is resolved against, as the page's renderer does. */
  | { type: 'init'; canvas: OffscreenCanvas; width: number; height: number; dpr: number; baseURI?: string }
  /** `id` comes back on the frame's `drawn`. */
  | ({ type: 'frame'; id: number; scene?: SceneDelta; overrides?: WireOverride[]; proposed?: WireProposed[] } & FrameInputs)
  | { type: 'snapshot'; id: number }
  /** Answered with a `pong` of the same `id`, to tell a busy worker from a dead one. */
  | { type: 'ping'; id: number }
  /** The answer to the worker's `image` request of the same `id`. `natural`: the size the source declares, which
   *  the raster the page held need not be at. */
  | { type: 'image'; id: number; src: string; bitmap?: ImageBitmap; natural?: ImageRasterSize; error?: string }
  /** The ids the last frame painted over `rect`, CSS pixels from the canvas's top-left. */
  | { type: 'readIds'; id: number; rect: Rect; minAlpha?: number; exclude?: number[] }
  /** The document's color at `point`, CSS pixels from the canvas's top-left, as of the last frame, the nodes that
   *  frame's `ghosts` names at their committed alphas. */
  | { type: 'sample'; id: number; point: { x: number; y: number } };

/** The rung the worker's view drew each node at, against what it last sent, for every node at a rung other than a
 *  plain `full`: each that entered one or changed, with its rung and whether it skips its children, and each that
 *  left. `replace`: `enter` is the whole record, and what the page holds goes first; sent after a reset, which follows
 *  a lost reply. */
export interface LodSkipsDelta {
  enter?: [id: string, rung: string, skips: boolean][];
  leave?: string[];
  replace?: true;
}

export type FromWorker =
  /** The worker took the canvas and can paint. */
  | { type: 'ready' }
  /** Frame `id` landed, or failed to paint. `painted`: it painted. `lost`: some of what it carried failed to land,
   *  so the page sends everything next. `lod` is present when the collapsed nodes moved, only on a frame that painted.
   *  `taken`: the number of the last animator call the worker has taken in, present when the frame carried any. */
  | { type: 'drawn'; id: number; sceneEpoch?: number; painted?: true; lost?: true; lod?: LodSkipsDelta; taken?: number; timing?: WorkerFrameTiming }
  /** `painting`: whether the host holds a canvas it can paint, which settles a start whose `ready` was lost. */
  | { type: 'pong'; id: number; painting: boolean }
  /** Something the worker owns changed its pixels: an image or glyph landed, or a lost context
   *  came back. The page schedules a frame. */
  | { type: 'dirty' }
  /** The worker cannot load `src` itself. */
  | { type: 'image'; id: number; src: string; size?: ImageRasterSize }
  | { type: 'snapshot'; id: number; bitmap: ImageBitmap | null }
  /** `null` when the worker has no frame to read. */
  | { type: 'ids'; id: number; ids: IdBuffer | null }
  /** Straight RGBA bytes; `null` when the worker has no frame to sample. */
  | { type: 'color'; id: number; rgba: Uint8ClampedArray | null }
  /** `fatal`: the worker cannot paint at all, as when it could not open a context on the canvas. */
  | { type: 'error'; message: string; fatal?: true };
