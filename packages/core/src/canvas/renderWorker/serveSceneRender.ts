/**
 * The worker's side of worker rendering: the renderer on the `OffscreenCanvas` the page handed
 * over, and the scene copy it paints. It runs no loop of its own. The page's frame loop, which
 * stops while nothing can see the canvas, sends a frame when one is due, and the worker paints
 * it as the message arrives.
 */
import {
  WeaselRenderer, subscribeGlyphReady, subscribeImageReady, viewToMat3,
  type DrawCommand, type FlattenTolerance, type IdBuffer, type ImageMinification, type ShaderProgramHandle,
} from '@weasel-js/renderer';
import type { AnyNode, AnyScene } from '../../core/scene/anyScene';
import type { View } from '../../core/viewport/view';
import { CANVAS_CONTEXT_ATTRIBUTES } from '../contextAttributes';
import { defaultDrawOne, paintBoundsFor } from '../defaultDrawOne';
import { subscribeNodeShapes } from '../NodeShape';
import type { SceneViewDrawOne } from '../nodeShapeTypes';
import type { PaintBoundsFn } from '../paintCull';
import type { PaintOverrides } from '../paintOverrides';
import { registerShaders } from '../registerShaders';
import { buildSceneViewCommands } from '../sceneViewRender';
import { createSceneViewTiles, type SceneViewTiles, type TiledViewLayers } from '../sceneViewTiles';
import { frameTileHost, tileHostOf } from '../tileHosts';
import { createLodState, readingLodState, type LodState } from '../lod/lodState';
import { createLodSkipsDiff } from '../lod/lodSkips';
import type { AnimationOp, FrameInputs, FromWorker, ToWorker } from './protocol';
import { createSceneMirror, type SceneMirror, type SceneMirrorOptions } from './sceneMirror';
import { createWorkerAnimations, type WorkerAnimation } from './workerAnimations';
import { foldAnimationOp } from './foldAnimationOp';
import { loadFromPage } from './workerImages';
import { createSceneSampler, documentLayers, type SceneSampler } from './sampleScene';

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
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  /** Without it, a stopped host still hears the port, and ignores what it hears. */
  removeEventListener?(type: 'message', listener: (event: MessageEvent) => void): void;
  /** Begins delivery: a `MessagePort` listened to with `addEventListener` delivers nothing until it
   *  is called. The host calls it once its listener is attached. */
  start?(): void;
}

interface Painting {
  renderer: WeaselRenderer;
  canvas: OffscreenCanvas;
  /** `null` until the first frame names one. */
  view: View | null;
  /** The last frame that painted, `null` before one has. */
  last: PaintedFrame | null;
  /** A resize emptied the canvas since the last frame painted. */
  cleared: boolean;
  tiles: SceneViewTiles;
  /** What this view drew each node as last frame. */
  lodState: LodState;
  size: { width: number; height: number; dpr: number };
  inputs: Required<Pick<FrameInputs, 'layers' | 'cull' | 'lod' | 'reducedMotion' | 'tiles' | 'tileBudget'>> & { extraCommands: FrameInputs['extraCommands'] };
}

/** What the last frame that painted drew, for a read of it: its view, density and inputs. The scene it walked is the
 *  worker's copy, not copied per frame, so a frame that takes its inputs and then does not paint moves past it. */
interface PaintedFrame {
  view: View;
  size: { width: number; height: number; dpr: number };
  inputs: Pick<Painting['inputs'], 'layers' | 'cull' | 'lod' | 'reducedMotion' | 'extraCommands'>;
  /** An untiled frame's commands, as an id read draws them. A tiled frame's pixels carry no ids for the layers from
   *  tiles, so a read replays it, once, into `replayed`. */
  commands?: DrawCommand[];
  replayed?: DrawCommand[];
  /** A frame has taken inputs since and not painted: the scene, its alphas and its rungs are newer than these pixels,
   *  so nothing can draw them again. */
  movedPast: boolean;
}

/** How a frame's nodes are drawn, the parts that are code. */
interface FrameHow {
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
  const { layers, cull, lod, extraCommands } = frame.inputs;
  return buildSceneViewCommands(
    scene, frame.view, how.drawOne, forSample ? undefined : extraCommands ?? undefined, how.alphaFor,
    forSample ? documentLayers(scene, layers) : layers, how.overrides,
    cull ? { ...frame.size, paintBounds: how.paintBounds } : undefined, frame.size.dpr, frame.view,
    { state: readingLodState(lodState), ...(lod ? { options: lod } : {}) },
  );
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
  post: (msg: FromWorker) => void, dirty: () => void,
): Painting | null {
  let renderer: WeaselRenderer;
  try {
    renderer = openRenderer(msg, options);
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e), fatal: true });
    return null;
  }
  msg.canvas.addEventListener('webglcontextrestored', dirty);
  post({ type: 'ready' });
  return {
    renderer, canvas: msg.canvas, size: { width: msg.width, height: msg.height, dpr: msg.dpr }, view: null, last: null, cleared: false,
    tiles: createSceneViewTiles(), lodState: createLodState(),
    inputs: { layers: {}, cull: false, lod: null, reducedMotion: false, tiles: null, tileBudget: null, extraCommands: undefined },
  };
}

/** Bring the worker's copy and `painting` to what `msg` carries. Each input that fails is skipped
 *  and the rest still land; returns what each failure threw, and whether the scene's was among them. */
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
    if (delta.reset) alphas.clear();
    sceneRefused = !step(() => mirror.apply(delta));
  }
  if (msg.overrides) step(() => mirror.setOverrides(msg.overrides!, msg.proposed));
  if (msg.scroll) step(() => mirror.setScroll(msg.scroll!));
  for (const [id, a] of msg.alpha ?? []) {
    if (a === 1) alphas.delete(id);
    else alphas.set(id, a);
  }
  if (msg.alpha) painting.tiles.repaint(msg.alpha.map(([id]) => id));
  if (msg.view) painting.view = msg.view;
  if (msg.layers) painting.inputs.layers = msg.layers;
  if (msg.cull !== undefined) painting.inputs.cull = msg.cull;
  if (msg.lod !== undefined) painting.inputs.lod = msg.lod;
  if (msg.reducedMotion !== undefined) painting.inputs.reducedMotion = msg.reducedMotion;
  if (msg.tiles !== undefined) painting.inputs.tiles = msg.tiles;
  if (msg.tileBudget !== undefined) painting.inputs.tileBudget = msg.tileBudget;
  if (msg.extraCommands !== undefined) painting.inputs.extraCommands = msg.extraCommands;
  if (msg.size) {
    const size = msg.size;
    painting.size = size;
    painting.cleared = true;
    step(() => painting.renderer.resize(size));
  }
  return { errors, sceneRefused };
}

/** Draw `scene` under `view` into `painting`, its tiled layers from tiles, and record it as the last frame once it has
 *  painted. Answers whether those tiles, or a change of rung under way, want another frame. */
function paintScene(painting: Painting, scene: AnyScene, view: View, how: FrameHow): boolean {
  const { renderer, size } = painting;
  const { layers, cull, extraCommands, tiles, tileBudget } = painting.inputs;
  const lod = painting.inputs.lod ?? undefined;
  const now = performance.now();
  const build = (tiled?: TiledViewLayers) => buildSceneViewCommands(
    scene, view, how.drawOne, extraCommands ?? undefined, how.alphaFor, layers, how.overrides,
    cull ? { ...size, paintBounds: how.paintBounds } : undefined, size.dpr, view,
    { state: painting.lodState, clock: { now, reducedMotion: () => painting.inputs.reducedMotion }, ...(lod ? { options: lod } : {}) },
    tiled && { layers: tiled, size },
  );
  const host = tiles ? frameTileHost(renderer, Object.values(tiles).map((t) => ({ tiles: t })), tileBudget ?? undefined) : tileHostOf(renderer);
  const commands = build(host && tiles ? painting.tiles.frame(host, tiles, { scene, ...how, ...(lod ? { lod } : {}) }) : undefined);
  host?.endFrame();
  renderer.render(commands, viewToMat3(view));
  const { reducedMotion } = painting.inputs;
  painting.last = {
    view, size: { ...size }, inputs: { layers, cull, lod: painting.inputs.lod, reducedMotion, extraCommands },
    ...(host && tiles ? {} : { commands }), movedPast: false,
  };
  painting.cleared = false;
  return (host?.owesFrame() ?? false) || painting.lodState.fading!();
}

/** Paint the scene over `port`. {@link serveSceneRender} is this over the worker's own scope.
 *  Several hosts can share a worker, one per port; the function returned stops this one, and
 *  lets go of its renderer. */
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
  const report = (e: unknown) => post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  const animations = createWorkerAnimations(options.animations ?? {}, dirty);
  const images = loadFromPage(post);
  const offs = [subscribeImageReady(dirty), subscribeGlyphReady(dirty), subscribeNodeShapes(dirty)];
  let painting: Painting | null = null;
  const alphas = new Map<string, number>();
  const alphaFor = (id: string): number => alphas.get(id) ?? 1;
  /** Whether the last paint that threw has had its retry. */
  let retried = false;
  /** Whether the last frame whose inputs failed to land has had its retry. */
  let refusedRetried = false;
  /** Animator calls that arrived before the scene they play on landed, run once it has. */
  const held: AnimationOp[] = [];
  const skips = createLodSkipsDiff();
  /** The page may hold rungs this host never sent or sent into a lost reply: a reset follows a lost one, and the
   *  next frame that paints answers with the whole record. */
  let skipsWhole = true;
  const sampler = createSceneSampler(options.shaders);

  /** Take in what `msg` carries and paint it. `landed` is false when an input failed to land, so the page
   *  counts the frame lost and sends everything next. */
  const frame = (msg: Extract<ToWorker, { type: 'frame' }>): { landed: boolean; painted: boolean } => {
    if (!painting) return { landed: true, painted: false };
    const { errors, sceneRefused } = takeInputs(msg, mirror, alphas, painting);
    const landed = errors.length === 0;
    if (landed) refusedRetried = false;
    else if (!refusedRetried) { refusedRetried = true; dirty(); }
    const { scene } = mirror;
    animations.at(msg.at, msg.resumed === true);
    for (const op of msg.animations ?? []) foldAnimationOp(held, op);
    const failed = scene && held.length > 0 ? animations.run(takeRunnable(held, sceneRefused), scene) : [];
    animations.advance();
    let painted = false;
    try {
      painted = paint(scene);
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
    return { landed, painted };
  };

  const how = (): FrameHow => ({ drawOne, paintBounds, alphaFor: alphas.size > 0 ? alphaFor : undefined, overrides: animations.animator });

  /** Whether it painted. */
  const paint = (scene: SceneMirror['scene']): boolean => {
    if (!painting) return false;
    const { renderer, view, size } = painting;
    if (!scene || !view || renderer.isContextLost()) return false;
    // `defaultDrawOne` reads the density it paints at here, as it reads `window`'s on the page.
    (globalThis as { devicePixelRatio?: number }).devicePixelRatio = size.dpr;
    const owes = paintScene(painting, scene, view, how());
    // The page owns the frame loop: ask it for the frame that bakes the rest, or fades on.
    if (owes) dirty();
    return true;
  };

  const receive = (msg: ToWorker): void => {
    switch (msg.type) {
      case 'init':
        painting = openPainting(msg, options, post, dirty);
        return;
      case 'frame': {
        if (msg.scene?.reset) skipsWhole = true;
        const { landed, painted } = frame(msg);
        // Only what was painted is published: the diff holds back what moved until a frame shows it.
        const lod = painting && painted ? skips.next(painting.lodState, skipsWhole) : undefined;
        if (painted) skipsWhole = false;
        post({ type: 'drawn', id: msg.id, ...(landed ? {} : { lost: true }), ...(lod ? { lod } : {}) });
        return;
      }
      case 'ping':
        post({ type: 'pong', id: msg.id });
        return;
      case 'snapshot':
        // Nothing to show before a frame has painted, nor once a resize emptied the canvas and no paint followed.
        void snapshot(painting?.last && !painting.cleared ? painting.canvas : null).then((bitmap) => {
          // Nothing answers for a host stopped while the bitmap was made, and nothing else will close it.
          if (disposed) return bitmap?.close();
          post({ type: 'snapshot', id: msg.id, bitmap }, bitmap ? [bitmap] : []);
        });
        return;
      case 'image':
        images.answer(msg);
        return;
      case 'sample':
        post({ type: 'color', id: msg.id, rgba: sample(painting, mirror.scene, sampler, { ...how(), alphaFor }, msg) });
        return;
      case 'readIds': {
        const ids = readIds(painting, mirror.scene, how(), msg);
        post({ type: 'ids', id: msg.id, ids }, ids ? [ids.data.buffer] : []);
      }
    }
  };

  const listener = (event: MessageEvent): void => {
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
  port.addEventListener('message', listener);
  port.start?.();
  return () => {
    if (disposed) return;
    disposed = true;
    port.removeEventListener?.('message', listener);
    held.length = 0;
    // A program's cancel can run consumer code that throws; the rest of the teardown still runs.
    try { animations.dispose(); } catch (e) { console.error('weasel render worker: stopping its animations threw', e); }
    for (const off of offs) off();
    images.dispose();
    sampler.dispose();
    painting?.canvas.removeEventListener('webglcontextrestored', dirty);
    painting?.renderer.dispose();
    painting = null;
  };
}

/** The calls of `held` to run now, taken out of it. A `play` goes after the scene changes its
 *  frame carries, so a program plays on the scene the page showed when it asked: while that scene
 *  was refused, every call from the first `play` on waits for a frame whose scene lands (the page
 *  sends the whole scene next). Calls ahead of it steer runs that exist already, and go now. */
function takeRunnable(held: AnimationOp[], sceneRefused: boolean): AnimationOp[] {
  if (!sceneRefused) return held.splice(0);
  const at = held.findIndex((op) => op.op === 'play');
  return held.splice(0, at < 0 ? held.length : at);
}

/** What tells the page that `msg` failed, where it waits on an answer. */
function noAnswerTo(msg: ToWorker): FromWorker | null {
  if (msg.type === 'frame') return { type: 'drawn', id: msg.id, lost: true };
  if (msg.type === 'readIds') return { type: 'ids', id: msg.id, ids: null };
  return msg.type === 'sample' ? { type: 'color', id: msg.id, rgba: null } : null;
}

/** The ids of the last frame that painted where `msg` asks: `null` once that frame cannot be drawn again. */
function readIds(painting: Painting | null, scene: AnyScene | null, how: FrameHow, msg: Extract<ToWorker, { type: 'readIds' }>): IdBuffer | null {
  const last = painting?.last;
  if (!painting || !last || painting.renderer.isContextLost()) return null;
  let commands = last.commands ?? last.replayed;
  if (!commands) {
    if (last.movedPast || !scene) return null;
    commands = last.replayed = replayFrame(scene, last, painting.lodState, how, false);
  }
  return painting.renderer.renderIds(commands, viewToMat3(last.view), {
    rect: msg.rect, minAlpha: msg.minAlpha, ...(msg.exclude ? { exclude: new Set(msg.exclude) } : {}),
  });
}

/** The document's color where `msg` asks, drawn again as `painting`'s last frame had it, the nodes a gesture is
 *  ghosting (those `msg.alpha` names) where the scene holds them. `null` once that frame cannot be drawn again. */
function sample(
  painting: Painting | null, scene: AnyScene | null, sampler: SceneSampler,
  how: FrameHow & { alphaFor: (id: string) => number }, msg: Extract<ToWorker, { type: 'sample' }>,
): Uint8ClampedArray | null {
  const last = painting?.last;
  if (!painting || !last || last.movedPast || !scene) return null;
  const own = new Map(msg.alpha);
  const frameHow: FrameHow = { ...how, alphaFor: (id) => own.get(id) ?? how.alphaFor(id) };
  return sampler.sample(scene, {
    view: last.view, size: last.size, build: (reading) => replayFrame(reading, last, painting.lodState, frameHow, true),
  }, msg.point, new Set(own.keys()));
}

/** What `canvas` shows, or `null` when it shows nothing or cannot be read: the page waits on it. */
async function snapshot(canvas: OffscreenCanvas | null): Promise<ImageBitmap | null> {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
  return createImageBitmap(canvas).catch(() => null);
}

/**
 * Serve scene rendering from the worker this runs in. A worker module is two lines — import
 * this, call it — plus whatever the page registers that paints: node shapes, fonts, paint kinds,
 * shader programs, and the scene registry. Hand the module to `<SceneViewCanvas worker>`.
 */
export function serveSceneRender(options: SceneRenderServeOptions = {}): () => void {
  return hostSceneRender(globalThis as unknown as RenderPort, options);
}
