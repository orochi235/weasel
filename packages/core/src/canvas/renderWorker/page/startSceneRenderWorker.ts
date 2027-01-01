/**
 * The page's side of worker rendering. It hands the canvas to the worker, and on each frame its
 * host asks for sends only what changed: the scene's changed nodes in their saved form, its pose
 * overrides, and the view, size and layer settings. No draw command crosses but the caller's own
 * `extraCommands`. Hit-testing, input and overlays stay on the page, which still holds the scene.
 */
import { createEmitter } from '@weasel-js/registry';
import type { DrawCommand, IdBuffer } from '@weasel-js/renderer';
import type { Scene } from '../../../core/scene/types';
import type { View } from '../../../core/viewport/view';
import type { CanvasIdReadOptions } from '../../extension/canvasExtension';
import { resolveDpr } from '../../backend/canvasRenderer';
import type { SceneViewLayers } from '../../sceneView/sceneViewRender';
import type { FrameTime, FromWorker, ToWorker, WorkerFrameTiming } from '../wire/protocol';
import { stampOf } from '../animations/animationStamp';
import { createFrameWriter } from '../wire/frameWriter';
import { clientFrameSync, createFrameSync, type FrameAck } from './frameSync';
import { createRequests } from './requests';
import { createWorkerReads } from './workerReads';
import {
  DEFAULT_WORKER_TIMEOUT, watchWorkerHealth, type RenderWorkerOptions, type RenderWorkerStatus,
} from './workerHealth';
import { workerAnimator, type WorkerAnimator } from '../animations/workerAnimator';
import { answerImage } from '../wire/workerImages';
import type { Rect } from '@weasel-js/geom';
import type { LodOptions } from '../../lod/lodWalk';
import { createLodSkips, type LodSkips } from '../../lod/lodSkips';
import type { TileBudgetOptions, WorkerTileOptions } from '../../../core/layers/tiles';

/** What the worker's animator follows of a page clock: a `ClockHandle` from `@weasel-js/clock`. */
export interface FollowedClock {
  clock: { readonly elapsed: number; readonly rate: number; subscribe(fn: () => void): () => void };
  onFrame(fn: () => void): () => void;
}

/** What a worker frame paints, beside the scene. */
export interface SceneRenderInputs<TData, TLayer extends string, TPose> extends SceneViewLayers {
  scene: Scene<TData, TLayer, TPose>;
  view: View;
  /** CSS pixels. */
  width: number;
  height: number;
  /** Default `devicePixelRatio`, read per frame. */
  dpr?: number;
  /** Skip what cannot reach the view, as `<SceneViewCanvas cull>`. */
  cull?: boolean;
  /** Level of detail for the scene's groups, as a `<SceneCanvas>` scene slot's `lod`. */
  lod?: LodOptions;
  /** Scene layers the worker keeps as tile pyramids, by layer id, baked by its renderer in its frames. */
  tiles?: Readonly<Partial<Record<TLayer, WorkerTileOptions>>>;
  /** What those layers share each frame, as `<SceneCanvas tileBudget>`. */
  tileBudget?: TileBudgetOptions;
  /** A per-node alpha multiplier, as `<SceneViewCanvas alphaFor>`. Called on the page for every
   *  node each frame; only the alphas that changed cross. */
  alphaFor?: (id: string) => number;
  /** Node ids selected in the view, for level-of-detail rungs that keep selected children. */
  selected?: readonly string[];
  /** The nodes the page hides from the worker this frame (`alphaFor` answering 0) to paint their ghosts itself, each
   *  with the alpha it has as committed: what a color sample of this frame reads it at. Sent when it changes. */
  ghosts?: readonly (readonly [string, number])[];
  /** A page clock the worker's animator follows, as `useAnimator({ clock })` does: its pause,
   *  rate and seeks reach the animations. Without one the animator runs on the page's frame times. */
  clock?: FollowedClock;
  /** World-space commands drawn over the scene. These cross whole, each time the array changes. */
  extraCommands?: readonly DrawCommand[];
  /** Measure this worker’s paint for the debug panel. */
  timed?: boolean;
}

/** A scene painted by a worker into a canvas the page handed it. */
export interface SceneRenderWorker<TData, TLayer extends string, TPose> {
  /** Change what the next frame paints. Fields left out keep their value. */
  update(inputs: Partial<SceneRenderInputs<TData, TLayer, TPose>>): void;
  /** Send the worker what changed and ask it for a frame. Call from a frame loop that stops
   *  while nothing can see the canvas. With a frame still in flight it sends nothing, and the
   *  worker's answer asks for another; a frame unanswered for the timeout counts as lost, and
   *  the next one carries everything. Returns `false` once failed or disposed. */
  sync(onTiming?: (timing: WorkerFrameTiming) => void): boolean;
  /** Hear when a frame is due: the scene or its overrides changed, or the worker's own pixels
   *  did. Returns an unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** The worker's animator, which plays the programs its module registered. */
  readonly animator: WorkerAnimator;
  /** The host's frame loop is back after time nobody saw: the worker's animator does not count it, and the animator
   *  calls made meanwhile count as made now; unless it follows a clock, whose position stands whatever the frame loop
   *  missed. */
  resumed(): void;
  /** The `pickId`s the worker's last frame painted over `rect`, CSS pixels from the canvas's
   *  top-left: `WeaselRenderer.renderIds` on that frame, a round trip away. `null` when there is
   *  no answer: before the first frame, once failed or disposed, after the timeout, or when an
   *  error in the worker lost it. */
  readIds(rect: Rect, options?: CanvasIdReadOptions): Promise<IdBuffer | null>;
  /** What the canvas shows now. `null` when it shows nothing yet, or there is no answer, as for
   *  `readIds`. */
  snapshot(): Promise<ImageBitmap | null>;
  /** The document's color at `point`, CSS pixels from the canvas's top-left, as straight RGBA bytes: the scene drawn
   *  again by the worker module's `drawOne`, as the last frame had it, annotation layers and `extraCommands` left
   *  out, and the nodes that frame's `ghosts` named at their committed alphas. `null` when there is no answer, as for
   *  `readIds`, or the point is off the canvas. */
  sampleColor(point: { x: number; y: number }): Promise<Uint8ClampedArray | null>;
  /** The rung the worker's last painted frame drew each node at, and whether it skipped its children, or `null`
   *  before its first. */
  lodSkips?(): LodSkips | null;
  /** Timing of the latest worker paint, when measured. */
  frameTiming?(): import('../wire/protocol').WorkerFrameTiming | undefined;
  /** How the worker stands. A failed worker is terminated already, and paints nothing more. */
  readonly status: RenderWorkerStatus;
  /** Hear when `status` changes. Returns an unsubscribe. */
  subscribeStatus(fn: () => void): () => void;
  /** Stop the worker, and with it the canvas's context. */
  dispose(): void;
}

/** Ask for a frame whenever the scene, its overrides or scroll offsets, or the clock move. */
function watchInputs(
  inputs: SceneRenderInputs<unknown, string, unknown>, due: () => void, overridesChanged: () => void,
): () => void {
  const { scene, clock } = inputs;
  const offs: (() => void)[] = [];
  const unwatch = () => { for (const off of offs.splice(0)) off(); };
  // Each subscription goes in as it is taken, so one that throws lets go of those before it.
  try {
    if (clock) {
      offs.push(clock.clock.subscribe(due));
      offs.push(clock.onFrame(due));
    }
    offs.push(scene.subscribe(due));
    offs.push(scene.overrides.subscribe(() => { overridesChanged(); due(); }));
    offs.push(scene.scroll.subscribe(due));
  } catch (e) {
    unwatch();
    throw e;
  }
  return unwatch;
}

/** Answer the worker's request for an image from the page's cache, unless `onDispose` fires first. */
function answerFromPage(
  request: Extract<FromWorker, { type: 'image' }>,
  post: (msg: ToWorker, transfer: Transferable[]) => void,
  onDispose: (fn: () => void) => () => void,
): void {
  let answered = false;
  let unhook = () => {};
  const stop = answerImage(request, (answer) => {
    answered = true;
    unhook();
    post(answer, answer.bitmap ? [answer.bitmap] : []);
  });
  if (!answered) unhook = onDispose(stop);
}

/** How many different warnings a client remembers having given. */
const WARNED_CAP = 100;

/** A warning that says each different thing once, so a worker that fails the same way every
 *  frame warns once, and a new failure still warns. Past {@link WARNED_CAP} different ones the
 *  oldest is forgotten, and may warn again. */
function onceEach(): (what: string, detail: unknown) => void {
  const warned = new Set<string>();
  return (what, detail) => {
    const key = `${what} ${String(detail)}`;
    if (warned.has(key)) return;
    if (warned.size >= WARNED_CAP) warned.delete(warned.values().next().value!);
    warned.add(key);
    console.warn(`weasel: ${what}`, detail);
  };
}

/** What hears a stopped client's worker: a snapshot bitmap that lands after the stop is closed,
 *  as nothing waits on it. Module-level, so it holds nothing of the client. */
const closeLateSnapshot = (event: MessageEvent<FromWorker>): void => {
  const msg = event.data;
  if (msg?.type === 'snapshot') msg.bitmap?.close();
};

/** Canvases whose control has gone to a worker, which no other worker can take. */
const HANDED_OVER = new WeakSet<HTMLCanvasElement>();

/** Whether `canvas` was handed to a worker, even by a start that then threw. */
export function wasHandedOver(canvas: HTMLCanvasElement): boolean {
  return HANDED_OVER.has(canvas);
}

/** Start painting `inputs.scene` into `canvas` from `worker`, a worker whose module calls
 *  `serveSceneRender`. The canvas is the worker's from here on: the page can no longer open a
 *  context on it or set its size attributes.
 *
 *  The client owns `worker` from the call: `dispose` terminates it, and so does a setup that
 *  throws, which rethrows its own error and leaves nothing watching. A canvas whose transfer went
 *  through before the throw cannot be handed over again.
 *
 *  Every request waits at most `options.timeout`. An error the worker raises after it started
 *  answers what was waiting as missing and lets later frames through; a worker that never
 *  started, cannot open a context, or stays silent through a ping fails for good: `status` says
 *  why, and the client releases what it holds. Restart with a new canvas and a new call. */
export function startSceneRenderWorker<TData, TLayer extends string, TPose>(
  worker: Worker,
  canvas: HTMLCanvasElement,
  initial: SceneRenderInputs<TData, TLayer, TPose>,
  options: RenderWorkerOptions = {},
): SceneRenderWorker<TData, TLayer, TPose> {
  const timeout = options.timeout ?? DEFAULT_WORKER_TIMEOUT;
  let inputs = initial;
  const frames = createFrameWriter();
  const due = createEmitter();
  let stopped = false;
  let timing: import('../wire/protocol').WorkerFrameTiming | undefined;
  let sceneEpoch = 0;
  let skips: ReturnType<typeof createLodSkips> | null = null;
  const warnOnce = onceEach();
  const post = (msg: ToWorker, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);
  const overdue = () => health.overdue();
  const frameAcks = createRequests<FrameAck>({
    missing: () => null, timeout, onTimeout: () => { timing = undefined; overdue(); },
  });
  const reads = createWorkerReads({ post, timeout, onTimeout: overdue, stopped: () => stopped });
  /** Each image request still waiting on the page's cache hears this to stop. */
  const disposing = createEmitter();
  let unwatch = () => {};
  const watch = () => {
    unwatch();
    unwatch = watchInputs(inputs, due.emit, frames.overridesChanged);
  };
  const lost = () => {
    try { frameAcks.drain(); } finally { reads.drain(); }
  };
  /** Take the client's listener off the worker, leaving one that holds none of it. */
  const detach = () => {
    worker.removeEventListener('message', onMessage);
    worker.addEventListener('message', closeLateSnapshot);
  };
  const release = () => {
    stopped = true;
    detach();
    unwatch();
    frameSync.dispose();
    disposing.emit();
    lost();
  };
  const health = watchWorkerHealth(worker, { timeout, post, warn: warnOnce, fatal: release, lost });

  const frameSync = createFrameSync({ frames, acks: frameAcks, post, due: due.emit, warn: warnOnce, stopped: () => stopped });
  /** Where the animator's timeline stands now: the followed clock's position, or the page's time. */
  const timeNow = (): FrameTime => {
    const { clock } = inputs;
    return clock ? { elapsed: clock.clock.elapsed, rate: clock.clock.rate } : { time: performance.now() };
  };
  const animator = workerAnimator((op) => {
    if (stopped) return;
    frameSync.queue(op, stampOf(timeNow));
    due.emit();
  });

  function onMessage(event: MessageEvent<FromWorker>): void {
    const msg = event.data;
    reads.settle(msg);
    if (stopped) return;
    if (msg.type === 'drawn') {
      if (frameAcks.waits(msg.id)) timing = inputs.timed && !msg.lost ? msg.timing : undefined;
      // Even from a frame that timed out: what it took in need not go again.
      if (msg.taken !== undefined) frameSync.taken(msg.taken);
      // Only a frame that painted says what the worker drew: before one, there is no record.
      if (msg.painted && (msg.sceneEpoch ?? 0) === sceneEpoch) (skips ??= createLodSkips()).apply(msg.lod);
      // Settled as landed, not lost: the worker asks for its own retry, and a frame refused
      // every time must not resend the whole scene each frame.
      if (msg.lost && frameAcks.waits(msg.id)) frames.lost();
      frameAcks.settle(msg.id, { timing: msg.lost ? undefined : msg.timing });
    }
    else if (msg.type === 'dirty') due.emit();
    else if (msg.type === 'image') answerFromPage(msg, post, disposing.subscribe);
  }
  worker.addEventListener('message', onMessage);

  try {
    const dpr = resolveDpr(initial.dpr);
    const offscreen = canvas.transferControlToOffscreen();
    HANDED_OVER.add(canvas);
    const baseURI = typeof document === 'undefined' ? undefined : document.baseURI;
    post({ type: 'init', canvas: offscreen, width: initial.width, height: initial.height, dpr, ...(baseURI ? { baseURI } : {}) }, [offscreen]);
    watch();
  } catch (e) {
    release();
    health.dispose();
    worker.terminate();
    throw e;
  }

  const client: SceneRenderWorker<TData, TLayer, TPose> = {
    update(next) {
      if (stopped) return;
      const sceneMoved = next.scene !== undefined && next.scene !== inputs.scene;
      const clockMoved = 'clock' in next && next.clock !== inputs.clock;
      inputs = { ...inputs, ...next };
      if (!inputs.timed || sceneMoved) timing = undefined;
      if (sceneMoved) {
        sceneEpoch = frames.replaceScene();
        skips = null;
      }
      if (sceneMoved || clockMoved) watch();
      // The last frame's time stands on the old clock's timeline, or the page's.
      if (clockMoved) frameSync.resume(stampOf(timeNow));
    },
    sync(onTiming) {
      if (stopped) return false;
      frameSync.sync(() => frames.write(inputs as unknown as SceneRenderInputs<unknown, string, unknown>), timeNow(), onTiming);
      return true;
    },
    subscribe: due.subscribe,
    animator,
    // On a clock the clock's position is the time, hidden or not, as `useAnimator({ clock })` has it.
    resumed() { if (!inputs.clock) frameSync.resume(stampOf(timeNow)); },
    readIds: reads.readIds,
    sampleColor: reads.sampleColor,
    snapshot: reads.snapshot,
    lodSkips: () => skips,
    frameTiming: () => stopped ? undefined : timing,
    get status() { return health.status; },
    subscribeStatus: health.subscribe,
    dispose() {
      if (stopped) return;
      release();
      health.dispose();
      worker.terminate();
    },
  };
  clientFrameSync.set(client, frameSync);
  return client;
}
