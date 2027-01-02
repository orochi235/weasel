/**
 * Who paints a `<SceneCanvas>`'s scene layers: the page, or a render worker. Either branch names
 * every prop the other forbids, so a prop worker mode cannot honor is a type error, not a no-op.
 */
import type { CanvasPagePlacement } from '../surface/canvasProps';
import type { FollowedClock } from '../renderWorker/page/startSceneRenderWorker';
import type { CustomLayerEntry } from '../layers/layerSlots';
import type { SceneSlotConfig } from '../sceneSlot/buildSceneLayer';
import type { LodOptions } from '../lod/lodWalk';
import type { WorkerTileOptions } from 'core/layers/tiles';

/** The page paints the scene layers. */
export interface PagePaintedScene {
  worker?: undefined;
  workerTimeout?: undefined;
  clock?: undefined;
}

/** What the scene slot takes in worker mode: data only, since the worker module's `drawOne`
 *  paints. `ghostAlpha` sets the page-painted ghost of a node in flight. */
export interface WorkerSceneSlot {
  cull?: boolean;
  /** Level-of-detail options, sent to the worker's scene walk. */
  lod?: LodOptions;
  /** Scene layers the worker keeps as tile pyramids, as `<SceneCanvas tiles>`. */
  tiles?: Readonly<Record<string, WorkerTileOptions>>;
  ghostAlpha?: number;
  objects?: undefined;
  toPose?: undefined;
  drawOne?: undefined;
  drawnPose?: undefined;
  derivedPathOf?: undefined;
  alphaFor?: undefined;
  postProcess?: undefined;
  paintBounds?: undefined;
  cache?: undefined;
  clipOf?: undefined;
  flagsOf?: undefined;
  shapes?: undefined;
}

type AssertNoMissingFields<Missing extends never> = Missing;
export type WorkerSceneSlotCoverage = AssertNoMissingFields<
  Exclude<keyof SceneSlotConfig<{ id: string }, unknown>, keyof WorkerSceneSlot>
>;

/** A render worker paints the scene layers; the page paints the rest of the stack. */
export interface WorkerPaintedScene {
  /**
   * Start the render worker, whose module calls `serveSceneRender` from
   * `@weasel-js/core/render-worker` and registers what paints a node there. The scene layers paint
   * from it into a canvas handed over with `transferControlToOffscreen`; the layers below and above
   * them (grid, chrome, previews, consumer layers) paint on the page, each run of them its own
   * canvas in one stack. A page layer between two scene layers cuts the scene in two, and each
   * part gets a worker of its own. Called once per such part per mount.
   *
   * The ref's `readIds` and `pickAt` read the worker's ids a round trip away, and `readIdsSync`
   * answers `null`, so `geometry.picking: 'pixels'` walks the shapes. An animation is the worker
   * module's too: play it through the ref's `worker.animator`.
   *
   * The ref's `worker.status` says when a worker has failed (its module never ran, it could not
   * open a context, or it stopped answering), and `worker.restart()` mounts new canvases for new
   * workers.
   */
  worker: () => Worker;
  /** Milliseconds a frame, snapshot or id read waits for a worker before it settles as missing; a
   *  worker silent for twice this fails as `unresponsive`. Default 10 000; `Infinity` waits. */
  workerTimeout?: number;
  /** A page clock the worker's animator follows: its pause, rate and seeks reach the animations. */
  clock?: FollowedClock;
  /** Data only in worker mode: the worker's copy of the scene says where a layer reaches and what changed. */
  tiles?: Readonly<Record<string, WorkerTileOptions | undefined>>;
  /** Not in worker mode: animations run in the worker (`ref.worker.animator`). */
  animator?: undefined;
  /** Not in worker mode: a worker canvas cannot be a tile of a shared buffer. */
  paintInto?: undefined;
  inputElement?: undefined;
  /** Not in worker mode: the worker's canvas and the page's beside it paint with WebGL 2. */
  backend?: undefined;
  layers?: { scene?: WorkerSceneSlot | CustomLayerEntry | null };
}

/** Who paints a `SceneCanvas`'s scene layers: the page, or a worker. */
export type SceneCanvasPaintedBy = (PagePaintedScene & CanvasPagePlacement) | WorkerPaintedScene;
