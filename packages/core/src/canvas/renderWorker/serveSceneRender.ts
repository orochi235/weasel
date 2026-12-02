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
import type { AnyNode } from '../../core/scene/anyScene';
import type { View } from '../../core/viewport/view';
import { CANVAS_CONTEXT_ATTRIBUTES } from '../contextAttributes';
import { defaultDrawOne, paintBoundsFor } from '../defaultDrawOne';
import { subscribeNodeShapes } from '../NodeShape';
import type { SceneViewDrawOne } from '../nodeShapeTypes';
import type { PaintBoundsFn } from '../paintCull';
import { registerShaders } from '../registerShaders';
import { buildSceneViewCommands } from '../sceneViewRender';
import type { AnimationOp, FrameInputs, FromWorker, ToWorker } from './protocol';
import { createSceneMirror, type SceneMirror, type SceneMirrorOptions } from './sceneMirror';
import { createWorkerAnimations, type WorkerAnimation } from './workerAnimations';
import { loadFromPage } from './workerImages';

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
  removeEventListener?(type: 'message', listener: (event: MessageEvent) => void): void;
}

interface Painting {
  renderer: WeaselRenderer;
  canvas: OffscreenCanvas;
  /** `null` until the first frame names one. */
  view: View | null;
  /** What the last frame drew, for an id read of it. */
  last: { commands: DrawCommand[]; view: View } | null;
  size: { width: number; height: number; dpr: number };
  inputs: Required<Pick<FrameInputs, 'layers' | 'cull' | 'lod'>> & { extraCommands: FrameInputs['extraCommands'] };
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
    renderer, canvas: msg.canvas, size: { width: msg.width, height: msg.height, dpr: msg.dpr }, view: null, last: null,
    inputs: { layers: {}, cull: false, lod: null, extraCommands: undefined },
  };
}

/** Bring the worker's copy and `painting` to what `msg` carries. Each input that fails is skipped
 *  and the rest still land; returns what each failure threw. */
function takeInputs(
  msg: Extract<ToWorker, { type: 'frame' }>, mirror: SceneMirror, alphas: Map<string, number>, painting: Painting,
): unknown[] {
  const errors: unknown[] = [];
  const step = (fn: () => void) => {
    try { fn(); } catch (e) { errors.push(e); }
  };
  if (msg.scene) {
    const delta = msg.scene;
    if (delta.reset) alphas.clear();
    step(() => mirror.apply(delta));
  }
  if (msg.overrides) step(() => mirror.setOverrides(msg.overrides!));
  if (msg.scroll) step(() => mirror.setScroll(msg.scroll!));
  for (const [id, a] of msg.alpha ?? []) {
    if (a === 1) alphas.delete(id);
    else alphas.set(id, a);
  }
  if (msg.view) painting.view = msg.view;
  if (msg.layers) painting.inputs.layers = msg.layers;
  if (msg.cull !== undefined) painting.inputs.cull = msg.cull;
  if (msg.lod !== undefined) painting.inputs.lod = msg.lod;
  if (msg.extraCommands !== undefined) painting.inputs.extraCommands = msg.extraCommands;
  if (msg.size) {
    const size = msg.size;
    painting.size = size;
    step(() => painting.renderer.resize(size));
  }
  return errors;
}

/** Paint the scene over `port`. {@link serveSceneRender} is this over the worker's own scope.
 *  Several hosts can share a worker, one per port; the function returned stops this one, and
 *  lets go of its renderer. */
export function hostSceneRender(port: RenderPort, options: SceneRenderServeOptions = {}): () => void {
  const drawOne = (options.drawOne ?? defaultDrawOne) as SceneViewDrawOne<unknown, string, unknown>;
  const paintBounds = (options.paintBounds ?? paintBoundsFor(drawOne)) as PaintBoundsFn<AnyNode, unknown> | undefined;
  const mirror = createSceneMirror(options.scene);
  const post = (msg: FromWorker, transfer?: Transferable[]): void => {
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
  /** Animator calls that arrived before the scene loaded, run once it has. */
  const held: AnimationOp[] = [];

  /** Take in what `msg` carries and paint it. `false` when an input failed to land, so the page
   *  counts the frame lost and sends everything next. */
  const frame = (msg: Extract<ToWorker, { type: 'frame' }>): boolean => {
    if (!painting) return true;
    const errors = takeInputs(msg, mirror, alphas, painting);
    const landed = errors.length === 0;
    if (landed) refusedRetried = false;
    else if (!refusedRetried) { refusedRetried = true; dirty(); }
    const { scene } = mirror;
    animations.at(msg.at, msg.resumed === true);
    if (msg.animations) held.push(...msg.animations);
    const failed = scene && held.length > 0 ? animations.run(held.splice(0), scene) : [];
    animations.advance();
    try {
      paint(scene);
      retried = false;
    } catch (e) {
      // As the page's frame loop does: the page sends a frame only when something changes, so a
      // failed paint would otherwise stand until then. One retry, so a paint that always throws doesn't spin.
      if (!retried) { retried = true; dirty(); }
      errors.push(e);
    } finally {
      for (const e of [...errors, ...failed]) report(e);
    }
    return landed;
  };

  const paint = (scene: SceneMirror['scene']): void => {
    if (!painting) return;
    const { renderer, view, size, inputs } = painting;
    if (!scene || !view || renderer.isContextLost()) return;
    // `defaultDrawOne` reads the density it paints at here, as it reads `window`'s on the page.
    (globalThis as { devicePixelRatio?: number }).devicePixelRatio = size.dpr;
    const commands = buildSceneViewCommands(
      scene, view, drawOne, inputs.extraCommands ?? undefined, alphas.size > 0 ? alphaFor : undefined, inputs.layers, animations.animator,
      inputs.cull ? { ...size, paintBounds } : undefined, size.dpr, view, inputs.lod ? { options: inputs.lod } : undefined,
    );
    renderer.render(commands, viewToMat3(view));
    painting.last = { commands, view };
  };

  const receive = (msg: ToWorker): void => {
    switch (msg.type) {
      case 'init':
        painting = openPainting(msg, options, post, dirty);
        return;
      case 'frame':
        post(frame(msg) ? { type: 'drawn', id: msg.id } : { type: 'drawn', id: msg.id, lost: true });
        return;
      case 'ping':
        post({ type: 'pong', id: msg.id });
        return;
      case 'snapshot':
        void snapshot(painting?.canvas ?? null).then((bitmap) =>
          post({ type: 'snapshot', id: msg.id, bitmap }, bitmap ? [bitmap] : []));
        return;
      case 'image':
        images.answer(msg);
        return;
      case 'readIds': {
        const ids = readIds(painting, msg);
        post({ type: 'ids', id: msg.id, ids }, ids ? [ids.data.buffer] : []);
      }
    }
  };

  const listener = (event: MessageEvent): void => {
    const msg = event.data as ToWorker;
    try {
      receive(msg);
    } catch (e) {
      // The page waits on these answers.
      if (msg.type === 'frame') post({ type: 'drawn', id: msg.id, lost: true });
      else if (msg.type === 'readIds') post({ type: 'ids', id: msg.id, ids: null });
      report(e);
    }
  };
  port.addEventListener('message', listener);
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    port.removeEventListener?.('message', listener);
    for (const off of offs) off();
    images.dispose();
    painting?.canvas.removeEventListener('webglcontextrestored', dirty);
    painting?.renderer.dispose();
    painting = null;
  };
}

function readIds(painting: Painting | null, msg: Extract<ToWorker, { type: 'readIds' }>): IdBuffer | null {
  const last = painting?.last;
  if (!painting || !last || painting.renderer.isContextLost()) return null;
  return painting.renderer.renderIds(last.commands, viewToMat3(last.view), {
    rect: msg.rect, minAlpha: msg.minAlpha, ...(msg.exclude ? { exclude: new Set(msg.exclude) } : {}),
  });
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
