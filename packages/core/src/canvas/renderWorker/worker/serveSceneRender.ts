/**
 * The worker's side of worker rendering: the renderer on the `OffscreenCanvas` the page handed
 * over, and the scene copy it paints. It runs no loop of its own. The page's frame loop, which
 * stops while nothing can see the canvas, sends a frame when one is due, and the worker paints
 * it as the message arrives.
 */
import { subscribeShaderSources } from '../../backend/subscribeShaderSources';
import {
  DEFAULT_FLATTEN_TOLERANCE_PX, WeaselRenderer,
  type FlattenTolerance, type ImageMinification, type ShaderProgramHandle,
} from '@weasel-js/renderer';
import type { AnyNode } from '../../../core/scene/anyScene';
import { CANVAS_CONTEXT_ATTRIBUTES } from '../../backend/contextAttributes';
import { defaultDrawOne, paintBoundsFor } from '../../nodeDraw/defaultDrawOne';
import { subscribeLateContent } from '../../frame/lateContent';
import type { SceneViewDrawOne } from '../../shapeTrait/nodeShapeTypes';
import type { PaintBoundsFn } from '../../nodeDraw/paintCull';
import { registerShaders } from '../../backend/registerShaders';
import { createSceneViewTiles } from '../../sceneView/sceneViewTiles';
import { createLodState, type LodState } from '../../lod/lodState';
import { createLodSkipsDiff } from '../../lod/lodSkips';
import type { FromWorker, ToWorker } from '../wire/protocol';
import { createSceneMirror, type SceneMirror, type SceneMirrorOptions } from './sceneMirror';
import { createWorkerAnimations, type TakenAnimation, type WorkerAnimation } from '../animations/workerAnimations';
import { foldAnimationOp } from '../animations/foldAnimationOp';
import { loadFromPage } from '../wire/workerImages';
import { createSceneSampler } from './sampleScene';
import { paintNow, recordPaintedFrame, readFrameIds, sampleFrame, shownFrame, type FrameHow, type Painting } from './paintedFrame';

/** How a render worker paints. Everything here is code, so it is the worker module's to give:
 *  a function cannot cross from the page. */
export interface SceneRenderServeOptions {
  /** Paints one node. Default `defaultDrawOne`, which draws every registered node shape — so a
   *  shape the page registers with `registerNodeShape` has to be registered in the worker module
   *  too. */
  drawOne?: SceneViewDrawOne<never, string, never>;
  /** Where `drawOne`'s output for a node can reach, for a page that asks for `cull`. Defaults to
   *  `defaultPaintBounds` when `drawOne` is `defaultDrawOne`. */
  paintBounds?: PaintBoundsFn<never, never>;
  /** What the worker's copy of the scene is built with: the page scene's `registry`, which its
   *  node functions resolve against, and its `composition`, `layoutFrame` and `quantize`. */
  scene?: SceneMirrorOptions;
  /** Custom programs the paint draws with — a handle from `registerProgram`, its source in
   *  GLSL, WGSL or both. */
  shaders?: readonly ShaderProgramHandle[];
  /** Programs the page can play on the worker's animator by key, through `workerRef`'s
   *  `animator.play(key, params)`. Their color and trim overrides paint as an `animator` does on
   *  the page. */
  animations?: Readonly<Record<string, WorkerAnimation>>;
  flattenTolerance?: FlattenTolerance;
  imageMinification?: ImageMinification;
  retainBudget?: number;
}

/** The two ends of a worker's message channel the host uses: a worker's own scope, or a
 *  `MessagePort`. What crosses it is the page's and the host's private business. */
export interface RenderPort {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  /** `close` is a `MessagePort`'s, fired when the page closes its end: the host stops as its returned function would
   *  stop it. A listener is called only for an event whose `type` is the one it was added for, so a port that hands
   *  every listener every message still works. */
  addEventListener(type: 'message' | 'close', listener: (event: MessageEvent) => void): void;
  /** Without it, a stopped host's listeners stay on the port, holding nothing of the host: they close the bitmap of
   *  an image answer that comes late and ignore the rest. */
  removeEventListener?(type: 'message' | 'close', listener: (event: MessageEvent) => void): void;
  /** Begins delivery: a `MessagePort` listened to with `addEventListener` delivers nothing until it
   *  is called. The host calls it once its listener is attached. */
  start?(): void;
}

/** What the worker's sampler is opened with: what {@link openRenderer} gives the renderer that paints, the renderer's
 *  own defaults spelled out where the module set none, since a raster session's differ. */
function samplerOptions({ shaders, imageMinification, flattenTolerance }: SceneRenderServeOptions) {
  return {
    ...(shaders ? { shaders } : {}),
    imageMinification: imageMinification ?? 'auto',
    flattenTolerance: flattenTolerance ?? { px: DEFAULT_FLATTEN_TOLERANCE_PX },
  };
}

function openRenderer(
  msg: Extract<ToWorker, { type: 'init' }>, options: SceneRenderServeOptions,
): WeaselRenderer {
  const gl = msg.canvas.getContext('webgl2', CANVAS_CONTEXT_ATTRIBUTES);
  if (!gl) throw new Error('weasel render worker: no WebGL2 context on the canvas');
  const renderer = new WeaselRenderer({
    gl, canvas: msg.canvas, width: msg.width, height: msg.height, dpr: msg.dpr,
    flattenTolerance: options.flattenTolerance,
    imageMinification: options.imageMinification,
    retainBudget: options.retainBudget,
  });
  registerShaders(renderer, options.shaders);
  return renderer;
}

/** What the worker paints with, from the canvas the page handed it: `null`, said to the page as
 *  fatal, when it cannot open a context on it. */
function openPainting(
  msg: Extract<ToWorker, { type: 'init' }>, options: SceneRenderServeOptions,
  post: (msg: FromWorker) => void, dirty: () => void, contextLost: () => void,
): Painting | null {
  let renderer: WeaselRenderer;
  try {
    renderer = openRenderer(msg, options);
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e), fatal: true });
    return null;
  }
  msg.canvas.addEventListener('webglcontextlost', contextLost);
  msg.canvas.addEventListener('webglcontextrestored', dirty);
  post({ type: 'ready' });
  return {
    renderer, canvas: msg.canvas, size: { width: msg.width, height: msg.height, dpr: msg.dpr }, view: null, last: null, cleared: false,
    tiles: createSceneViewTiles(), lodState: createLodState(),
    inputs: { layers: {}, cull: false, lod: null, reducedMotion: false, tiles: null, tileBudget: null, ghosts: null, selected: [], extraCommands: undefined },
  };
}

/** Bring the worker's copy and `painting` to what `msg` carries. Each input that fails is skipped
 *  and the rest still land. Scene refusal also skips node state and extra drawing commands. The camera,
 *  layer visibility and order, tiling, and LOD are view settings and still apply to the scene it holds. */
function takeInputs(
  msg: Extract<ToWorker, { type: 'frame' }>, mirror: SceneMirror, alphas: Map<string, number>, painting: Painting,
): { errors: unknown[]; sceneRefused: boolean } {
  const errors: unknown[] = [];
  const step = (fn: () => void): boolean => {
    try { fn(); return true; } catch (e) { errors.push(e); return false; }
  };
  let sceneRefused = false;
  if (msg.scene) {
    const delta = msg.scene;
    sceneRefused = !step(() => mirror.apply(delta));
  }
  if (!sceneRefused) {
    if (msg.scene?.reset) {
      alphas.clear();
      if (msg.sceneEpoch !== undefined && msg.sceneEpoch !== painting.sceneEpoch) {
        painting.lodState = createLodState();
        painting.sceneEpoch = msg.sceneEpoch;
      }
    }
    if (msg.overrides) step(() => mirror.setOverrides(msg.overrides!, msg.proposed));
    if (msg.scroll) step(() => mirror.setScroll(msg.scroll!));
    for (const [id, a] of msg.alpha ?? []) {
      if (a === 1) alphas.delete(id);
      else alphas.set(id, a);
    }
    if (msg.alpha) painting.tiles.repaint(msg.alpha.map(([id]) => id));
    if (msg.selected !== undefined) painting.inputs.selected = msg.selected;
    if (msg.ghosts !== undefined) painting.inputs.ghosts = msg.ghosts;
    if (msg.extraCommands !== undefined) painting.inputs.extraCommands = msg.extraCommands;
  }
  if (msg.view) painting.view = msg.view;
  if (msg.layers) painting.inputs.layers = msg.layers;
  if (msg.cull !== undefined) painting.inputs.cull = msg.cull;
  if (msg.lod !== undefined) painting.inputs.lod = msg.lod;
  if (msg.reducedMotion !== undefined) painting.inputs.reducedMotion = msg.reducedMotion;
  if (msg.tiles !== undefined) painting.inputs.tiles = msg.tiles;
  if (msg.tileBudget !== undefined) painting.inputs.tileBudget = msg.tileBudget;
  if (msg.size) {
    const size = msg.size;
    painting.size = size;
    painting.cleared = true;
    recordPaintedFrame(painting, null);
    step(() => painting.renderer.resize(size));
  }
  return { errors, sceneRefused };
}

/** The port can outlive the host, so its listener retains only outstanding reply ids after stop. */
interface HostCell {
  host: { receive: (event: MessageEvent) => void; stop: () => void } | null;
  outstanding: Set<number>;
}

function portListeners(port: RenderPort, cell: HostCell) {
  const message = (event: MessageEvent): void => {
    if (cell.host) return cell.host.receive(event);
    const msg = event.data as ToWorker | undefined;
    if (msg?.type !== 'image' || !cell.outstanding.delete(msg.id)) return;
    if (cell.outstanding.size === 0) port.removeEventListener?.('message', message);
    msg.bitmap?.close();
  };
  return {
    message,
    close: (event: MessageEvent): void => {
      if (event.type === 'close') cell.host?.stop();
    },
  };
}

/** Paint the scene over `port`. {@link serveSceneRender} is this over the worker's own scope.
 *  Several hosts can share a worker, one per port; the function returned stops this one, and
 *  lets go of its renderer. A `MessagePort` whose page closes its end stops the host too, where
 *  the browser fires `close`; elsewhere the function returned is the way to stop it. */
export function hostSceneRender(port: RenderPort, options: SceneRenderServeOptions = {}): () => void {
  const drawOne = (options.drawOne ?? defaultDrawOne) as SceneViewDrawOne<unknown, string, unknown>;
  const paintBounds = (options.paintBounds ?? paintBoundsFor(drawOne)) as PaintBoundsFn<AnyNode, unknown> | undefined;
  const mirror = createSceneMirror(options.scene);
  /** Set by the function returned: a stopped host neither listens nor speaks. */
  let disposed = false;
  const post = (msg: FromWorker, transfer?: Transferable[]): void => {
    if (disposed) return;
    if (transfer) port.postMessage(msg, transfer);
    else port.postMessage(msg);
  };
  const dirty = () => post({ type: 'dirty' });
  // The pixels went with the context: until a paint completes, nothing the canvas shows answers for the last frame.
  const contextLost = () => {
    if (!painting) return;
    painting.cleared = true;
    recordPaintedFrame(painting, null);
  };
  const report = (e: unknown) => post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  const animations = createWorkerAnimations(options.animations ?? {}, dirty);
  const images = loadFromPage(post);
  const offs = [subscribeLateContent(dirty),
    subscribeShaderSources(options.shaders?.map((shader) => shader.id) ?? [], dirty)];
  let painting: Painting | null = null;
  const alphas = new Map<string, number>();
  const alphaFor = (id: string): number => alphas.get(id) ?? 1;
  /** Whether the last paint that threw has had its retry. */
  let retried = false;
  /** Whether the last frame whose inputs failed to land has had its retry. */
  let refusedRetried = false;
  /** Animator calls that arrived before the scene they play on landed, run once it has. */
  const held: TakenAnimation[] = [];
  /** The number of the last animator call taken in: one the page sends again, its frame's answer lost, is skipped. */
  let taken = 0;
  const skips = createLodPublisher();
  const sampler = createSceneSampler(samplerOptions(options));

  /** Take in what `msg` carries and paint it. `landed` is false when an input failed to land, so the page
   *  counts the frame lost and sends everything next. */
  const frame = (msg: Extract<ToWorker, { type: 'frame' }>): { landed: boolean; painted: boolean; timing?: import('../wire/protocol').WorkerFrameTiming } => {
    if (!painting) return { landed: true, painted: false };
    const { errors, sceneRefused } = takeInputs(msg, mirror, alphas, painting);
    const landed = errors.length === 0;
    if (landed) refusedRetried = false;
    else if (!refusedRetried) { refusedRetried = true; dirty(); }
    const { scene } = mirror;
    animations.at(msg.at);
    for (const { n, ...call } of msg.animations ?? []) {
      if (n <= taken) continue;
      taken = n;
      // Held or run, it is taken in.
      foldAnimationOp(held, call as TakenAnimation, 'sent');
    }
    const failed = scene && held.length > 0 ? animations.run(takeRunnable(held, sceneRefused), scene) : [];
    animations.advance();
    let painted = false;
    let timing: import('../wire/protocol').WorkerFrameTiming | undefined;
    try {
      const done = painting && scene ? paintNow(painting, scene, how(), msg.timed) : null;
      painted = done !== null;
      timing = done?.timing;
      // The page owns the frame loop: ask it for the frame that bakes the rest, or fades on.
      if (done?.owes) dirty();
      retried = false;
    } catch (e) {
      // As the page's frame loop does: the page sends a frame only when something changes, so a
      // failed paint would otherwise stand until then. One retry, so a paint that always throws doesn't spin.
      if (!retried) { retried = true; dirty(); }
      errors.push(e);
    } finally {
      // The scene, alphas and rungs have moved on from the pixels the last frame left.
      if (!painted && painting?.last) painting.last.movedPast = true;
      for (const e of [...errors, ...failed]) report(e);
    }
    return { landed, painted, timing };
  };
  const how = (): FrameHow => ({ drawOne, paintBounds, alphaFor: alphas.size > 0 ? alphaFor : undefined, overrides: animations.animator });

  const receive = (msg: ToWorker): void => {
    switch (msg.type) {
      case 'init':
        images.setBase(msg.baseURI);
        painting = openPainting(msg, options, post, dirty, contextLost);
        return;
      case 'frame': {
        const { landed, painted, timing } = frame(msg);
        const lod = skips.next(painting?.lodState, msg, painted);
        post({
          type: 'drawn', id: msg.id, ...(painting?.sceneEpoch === undefined ? {} : { sceneEpoch: painting.sceneEpoch }),
          ...(painted ? { painted: true } : {}), ...(landed ? {} : { lost: true }), ...(lod ? { lod } : {}),
          ...(msg.animations ? { taken } : {}),
          ...(timing ? { timing } : {}),
        });
        return;
      }
      case 'ping':
        post({ type: 'pong', id: msg.id, painting: painting !== null });
        return;
      case 'snapshot':
        void answerSnapshot(painting, msg.id, post, () => disposed);
        return;
      case 'image':
        images.answer(msg, false);
        return;
      case 'sample':
        post({ type: 'color', id: msg.id, rgba: sampleFrame(painting, mirror.scene, sampler, { ...how(), alphaFor }, msg) });
        return;
      case 'readIds': {
        const ids = readFrameIds(painting, mirror.scene, how(), msg);
        post({ type: 'ids', id: msg.id, ids }, ids ? [ids.data.buffer] : []);
      }
    }
  };

  const listen = (event: MessageEvent): void => {
    if (disposed) return;
    const msg = event.data as ToWorker;
    try {
      receive(msg);
    } catch (e) {
      const answer = noAnswerTo(msg);
      if (answer) post(answer);
      report(e);
    }
  };
  const cell: HostCell = { host: null, outstanding: new Set() };
  const listeners = portListeners(port, cell);
  const stop = (): void => {
    if (disposed) return;
    disposed = true;
    cell.host = null;
    cell.outstanding = images.dispose();
    port.removeEventListener?.('close', listeners.close);
    if (cell.outstanding.size === 0) port.removeEventListener?.('message', listeners.message);
    held.length = 0;
    // A program's cancel can run consumer code that throws; the rest of the teardown still runs.
    try { animations.dispose(); } catch (e) { console.error('weasel render worker: stopping its animations threw', e); }
    for (const off of offs) off();
    sampler.dispose();
    painting?.canvas.removeEventListener('webglcontextlost', contextLost);
    painting?.canvas.removeEventListener('webglcontextrestored', dirty);
    if (painting) recordPaintedFrame(painting, null);
    painting?.renderer.dispose();
    painting = null;
  };
  cell.host = { receive: listen, stop };
  // `close` first: a port that keeps one listener whatever the type keeps the one for messages.
  port.addEventListener('close', listeners.close);
  port.addEventListener('message', listeners.message);
  port.start?.();
  return stop;
}

/** The calls of `held` to run now, taken out of it. A `play` goes after the scene changes its
 *  frame carries, so a program plays on the scene the page showed when it asked: while that scene
 *  was refused, every call from the first `play` on waits for a frame whose scene lands (the page
 *  sends the whole scene next). Calls ahead of it steer runs that exist already, and go now, and so
 *  does every resume, which says what time went unseen and runs no code. */
function takeRunnable(held: TakenAnimation[], sceneRefused: boolean): TakenAnimation[] {
  if (!sceneRefused) return held.splice(0);
  const at = held.findIndex((call) => call.op?.op === 'play');
  if (at < 0) return held.splice(0);
  const now = held.splice(0, at);
  for (let i = 0; i < held.length;) {
    if (held[i]!.resumed) now.push(...held.splice(i, 1));
    else i++;
  }
  return now;
}

/** What tells the page that `msg` failed, where it waits on an answer. */
function noAnswerTo(msg: ToWorker): FromWorker | null {
  if (msg.type === 'frame') return { type: 'drawn', id: msg.id, lost: true };
  if (msg.type === 'readIds') return { type: 'ids', id: msg.id, ids: null };
  return msg.type === 'sample' ? { type: 'color', id: msg.id, rgba: null } : null;
}

/** Post what `painting`'s canvas shows, or `null` when it shows nothing or cannot be read: the page waits on it. It
 *  shows what {@link shownFrame} says it does. */
async function answerSnapshot(
  painting: Painting | null, id: number, post: (msg: FromWorker, transfer?: Transferable[]) => void, stopped: () => boolean,
): Promise<void> {
  const canvas = painting && shownFrame(painting) ? painting.canvas : null;
  const bitmap = !canvas || canvas.width === 0 || canvas.height === 0 ? null : await createImageBitmap(canvas).catch(() => null);
  // Nothing answers for a host stopped while the bitmap was made, and nothing else will close it.
  if (stopped()) return bitmap?.close();
  post({ type: 'snapshot', id, bitmap }, bitmap ? [bitmap] : []);
}

/** The level-of-detail delta each `drawn` carries. Only what was painted is published: the diff holds back what moved
 *  until a frame shows it. The page may hold rungs this host never sent, or sent into a lost reply; a reset follows a
 *  lost one, and the next frame that paints answers with the whole record. */
function createLodPublisher() {
  const diff = createLodSkipsDiff();
  let whole = true;
  return {
    next(state: LodState | undefined, msg: Extract<ToWorker, { type: 'frame' }>, painted: boolean) {
      if (msg.scene?.reset) whole = true;
      if (!state || !painted) return undefined;
      const delta = diff.next(state, whole);
      whole = false;
      return delta;
    },
  };
}

/**
 * Serve scene rendering from the worker this runs in. A worker module is two lines — import
 * this, call it — plus whatever the page registers that paints: node shapes, fonts, paint kinds,
 * shader programs, and the scene registry. Hand the module to `<SceneViewCanvas worker>`.
 */
export function serveSceneRender(options: SceneRenderServeOptions = {}): () => void {
  return hostSceneRender(globalThis as unknown as RenderPort, options);
}
