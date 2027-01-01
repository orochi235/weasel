/**
 * The one renderer lifetime in core. Every on-screen surface holds its
 * `WeaselRenderer` through a `leaseCanvasRenderer` lease.
 *
 * A lease holds its own renderer, so several can share one element: each
 * tenant painting a `tile` of a shared buffer gets a renderer of its own on
 * the element's one context. Release frees only what that renderer created;
 * the context itself is never lost.
 */
import { WeaselRenderer, type FlattenTolerance, type ImageMinification, type RenderOptions } from '@weasel-js/renderer';
import { viewToMat3 } from '@weasel-js/geom';
import type { ShaderProgramHandle } from '@weasel-js/renderer';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from '../../core/viewport/view';
import { createEmitter } from '@weasel-js/registry';
import { CANVAS_CONTEXT_ATTRIBUTES } from './contextAttributes';
import { chooseBackend, forgetLostDevice, rememberBackend, subscribeDeviceLost, type CanvasBackend } from './canvasBackend';
import { isRefused, refuse, refuseTile } from './canvasRefusals';
import { registerShaders } from './registerShaders';
import { canvasArrival, type CanvasBinding } from '../frame/canvasArrival';

export type { CanvasBackend } from './canvasBackend';

/** The live renderers painting into each element, across every lease. */
const TENANTS: WeakMap<HTMLCanvasElement, Set<WeaselRenderer>> = new WeakMap();
/** The device each WebGPU renderer was built on. */
const DEVICE_OF: WeakMap<WeaselRenderer, GPUDevice> = new WeakMap();

/** A renderer painting into the canvas, if any lease holds one. */
export function cachedCanvasRenderer(canvas: HTMLCanvasElement): WeaselRenderer | undefined {
  const set = TENANTS.get(canvas);
  return set ? set.values().next().value : undefined;
}

/** The size and density to paint a canvas at. `dpr` defaults to
 *  `window.devicePixelRatio`, read per paint. A canvas too large for the GPU at
 *  that density paints at the most it can: the renderer's `dpr`. */
export interface CanvasPaintSize {
  width: number;
  height: number;
  dpr?: number;
}

/** The density a canvas given `dpr` asks to paint at. What it paints at is its renderer's `dpr`, which is less where
 *  the canvas is too large for the GPU: {@link paintedDpr}. */
export function resolveDpr(dpr: number | undefined): number {
  return dpr ?? (globalThis.devicePixelRatio || 1);
}

/** The density `canvas` paints at, given `dpr`: its renderer's, or the one it asks for before it has one. */
export function paintedDpr(canvas: HTMLCanvasElement | null | undefined, dpr: number | undefined): number {
  return (canvas && cachedCanvasRenderer(canvas)?.dpr) ?? resolveDpr(dpr);
}

/** How one paint reaches the canvas, beyond its size. */
export interface CanvasPaintOptions {
  /** Paint a `width × height` tile of a buffer other surfaces share, at this
   *  origin in CSS pixels. The buffer is then the caller's to size: the
   *  renderer never resizes the element, which would have every co-tenant
   *  resize it to its own pane. Omit to own the whole element. */
  tile?: { x: number; y: number } | null;
  /** `WeaselRendererOptions.flattenTolerance`, applied from this paint on. */
  flattenTolerance?: FlattenTolerance;
  /** `WeaselRendererOptions.retainBudget`, applied from this paint on. */
  retainBudget?: number;
  /** `WeaselRendererOptions.imageMinification`, applied from this paint on. */
  imageMinification?: ImageMinification;
  /** Custom programs to compile on the renderer. Compiled when the renderer
   *  is created, and again when the set of ids changes. */
  shaders?: readonly ShaderProgramHandle[];
  /** The GPU API the canvas paints with, read when its first renderer is
   *  built; see {@link CanvasBackend}. Default the lease's own, `'webgl2'`
   *  unless it was given one. */
  backend?: CanvasBackend;
}

/** A paint's options, plus what `paint` hands `WeaselRenderer.render`. */
export interface CanvasRenderOptions extends CanvasPaintOptions {
  render?: RenderOptions;
}

/** A canvas renderer held for a surface's lifetime. */
export interface CanvasRendererLease {
  /** Draw `commands` into `canvas` — screen-space, one unit per CSS pixel,
   *  with `view` passed on as the frame's world→screen transform. `bind`,
   *  then render. A callback builds commands inside this renderer's image read scope.
   *  Returns `false` without painting where `bind` finds no
   *  renderer. */
  paint(
    canvas: HTMLCanvasElement,
    commands: DrawCommand[] | (() => DrawCommand[]),
    view: View,
    size: CanvasPaintSize,
    options?: CanvasRenderOptions,
  ): boolean;
  /** The renderer that paints `canvas` at `size`, ready to render: created on
   *  first use, resized, and given this paint's tile, tolerance, retain
   *  budget, and shaders.
   *  Frees the previous renderer first if the surface moved to another
   *  element, or between owning it whole and painting a tile of it. `null`
   *  where no context is available (jsdom, a failed context creation, or a
   *  context that is lost for now), and while the WebGPU device the canvas
   *  waits for is on its way. */
  bind(canvas: HTMLCanvasElement, size: CanvasPaintSize, options?: CanvasPaintOptions): WeaselRenderer | null;
  /** Run `fn` when the canvas gets a lost context back, after the renderer
   *  has rebuilt itself on it, and when a WebGPU device a `bind` waited for
   *  arrives. Nothing repaints a restored buffer on its own. Returns an
   *  unsubscribe. */
  subscribeRestored(fn: () => void): () => void;
  /** Free the held renderer and every GL object it owns. A later `paint`
   *  creates a fresh one. */
  release(): void;
}

interface Held {
  canvas: HTMLCanvasElement;
  renderer: WeaselRenderer;
  shared: boolean;
  lost: boolean;
  onLost: () => void;
  onRestored: () => void;
  offDeviceLost: (() => void) | null;
  width: number;
  height: number;
  dpr: number;
  tileX: number | null;
  tileY: number | null;
  flattenTolerance: FlattenTolerance | undefined;
  retainBudget: number | undefined;
  imageMinification: ImageMinification | undefined;
  shaderKey: string;
}

/** Identifies a set of custom programs by their ids, in order. */
export const shaderKeyOf = (shaders: readonly ShaderProgramHandle[] | undefined): string =>
  (shaders && shaders.length > 0 ? JSON.stringify(shaders.map((h) => h.id)) : '');

function free(held: Held): void {
  const set = TENANTS.get(held.canvas);
  set?.delete(held.renderer);
  held.canvas.removeEventListener('webglcontextlost', held.onLost);
  held.canvas.removeEventListener('webglcontextrestored', held.onRestored);
  held.offDeviceLost?.();
  if (set && set.size === 0) TENANTS.delete(held.canvas);
  held.renderer.dispose();
}

/** Throw where the context gave a shared canvas a smaller buffer than its host sized it to: each tile is placed in
 *  the size asked for, so every one would land in the wrong place. */
function refuseClampedBuffer(canvas: HTMLCanvasElement): void {
  const gl = canvas.getContext('webgl2');
  if (!gl) return;
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  // A lost context gives no buffer at all.
  if (!(width > 0 && height > 0) || (width >= canvas.width && height >= canvas.height)) return;
  throw new RangeError(`weasel: a shared canvas sized ${canvas.width} × ${canvas.height} got a ${width} × ${height} `
    + 'drawing buffer, the largest the GPU gives it: size it smaller, at a lower density');
}

/** What every renderer a lease builds takes from its first paint. */
type RendererSetup = Pick<CanvasPaintOptions, 'flattenTolerance' | 'retainBudget' | 'imageMinification'>
  & { width: number; height: number; dpr: number };

/** A WebGL 2 renderer on `canvas`, or `null` where it has no usable context. */
function createWebGL(
  binding: CanvasBinding, setup: RendererSetup, arrival: ReturnType<typeof canvasArrival>,
): WeaselRenderer | null {
  const { canvas, shared, backend } = binding;
  const gl = canvas.getContext('webgl2', CANVAS_CONTEXT_ATTRIBUTES);
  if (!gl) {
    // jsdom has no WebGL at all; a browser that has it and still answers null will not open it on this canvas.
    if (typeof WebGL2RenderingContext !== 'undefined') refuse(canvas, backend, 'the browser would not open a WebGL 2 context on it');
    return null;
  }
  if (typeof (gl as Partial<WebGL2RenderingContext>).enable !== 'function') return null;
  try {
    return new WeaselRenderer({ gl: gl as WebGL2RenderingContext, ...(shared ? {} : { canvas }), ...setup });
  } catch (e) {
    // A lost context fails to compile and may yet come back, with no renderer
    // listening to say so; anything else fails the same way next time.
    if ((gl as Partial<WebGL2RenderingContext>).isContextLost?.()) arrival.wait(binding);
    else refuse(canvas, backend, e);
    return null;
  }
}

/** A WebGPU renderer on `canvas`, or `null` where the canvas will not open a WebGPU context. */
function createWebGPU(canvas: HTMLCanvasElement, device: GPUDevice, setup: RendererSetup, backend: CanvasBackend): WeaselRenderer | null {
  const context = canvas.getContext('webgpu') as GPUCanvasContext | null;
  if (!context) return null;
  try {
    const renderer = new WeaselRenderer({ gpu: { device, canvas, context }, ...setup });
    DEVICE_OF.set(renderer, device);
    return renderer;
  } catch (e) {
    refuse(canvas, backend, e);
    return null;
  }
}

/** The renderer for this binding, or `null` for now. */
function createRenderer(
  binding: CanvasBinding, setup: RendererSetup, arrival: ReturnType<typeof canvasArrival>,
): WeaselRenderer | null {
  const { canvas, shared, backend } = binding;
  const choice = chooseBackend(canvas, backend, shared);
  if (choice.kind === 'wait') {
    arrival.wait(binding, choice.ready);
    return null;
  }
  if (choice.kind === 'refuse') {
    refuse(canvas, backend, choice.reason);
    return null;
  }
  if (choice.kind === 'refuse-tile') {
    // Not `refuse`: the canvas painted whole can still use its WebGPU context.
    refuseTile(canvas, choice.reason);
    return null;
  }
  if (choice.kind === 'webgpu') {
    const renderer = createWebGPU(canvas, choice.device, setup, backend);
    if (renderer) {
      rememberBackend(canvas, 'webgpu');
      return renderer;
    }
    if (isRefused(canvas, backend)) return null;
    if (!choice.fallback) {
      refuse(canvas, backend, 'it would not open a WebGPU context');
      return null;
    }
  }
  const renderer = createWebGL(binding, setup, arrival);
  if (renderer) rememberBackend(canvas, 'webgl2');
  return renderer;
}

/** Hold the renderer of the canvas a surface paints into, until released.
 *  `defaults.backend` is read at each paint that builds a renderer and gives
 *  no `backend` of its own. */
export function leaseCanvasRenderer(defaults: { backend?: () => CanvasBackend } = {}): CanvasRendererLease {
  let held: Held | null = null;
  const restored = createEmitter();
  const arrival = canvasArrival(restored.emit);
  const bind = (canvas: HTMLCanvasElement, size: CanvasPaintSize, options: CanvasPaintOptions = {}): WeaselRenderer | null => {
    const { width, height } = size;
    const dpr = resolveDpr(size.dpr);
    const tile = options.tile ?? null;
    const shared = tile !== null;

    // A lost WebGPU device does not come back: rebuild on the next one.
    const gone = held?.renderer.backend === 'webgpu' && held.renderer.isContextLost();
    // The device's own loss reaction may not have run yet: drop it now, or the rebuild lands on it.
    if (gone && held) forgetLostDevice(DEVICE_OF.get(held.renderer));
    if (held && (gone || held.canvas !== canvas || held.shared !== shared)) {
      free(held);
      held = null;
    }
    if (!held) {
      const backend = shared ? 'webgl2' : options.backend ?? defaults.backend?.() ?? 'webgl2';
      const binding = { canvas, shared, backend };
      arrival.cancelUnless(binding);
      if (isRefused(canvas, backend)) return null;
      const renderer = createRenderer(binding, {
        width, height, dpr,
        flattenTolerance: options.flattenTolerance,
        retainBudget: options.retainBudget,
        imageMinification: options.imageMinification,
      }, arrival);
      if (!renderer) return null;
      arrival.cancel();
      // Added after the renderer's own listeners, so a subscriber runs against
      // a renderer that has already recompiled.
      const mine: Held = held = {
        canvas, renderer, shared, width, height, dpr, tileX: null, tileY: null,
        flattenTolerance: options.flattenTolerance, retainBudget: options.retainBudget,
        imageMinification: options.imageMinification, shaderKey: '',
        lost: renderer.backend === 'webgl2' && renderer.isContextLost(),
        // A lost WebGPU device does not come back: the next paint rebuilds on another.
        offDeviceLost: renderer.backend === 'webgpu' ? subscribeDeviceLost(restored.emit) : null,
        onLost: () => { mine.lost = true; },
        onRestored: () => {
          mine.lost = false;
          restored.emit();
        },
      };
      canvas.addEventListener('webglcontextlost', held.onLost);
      canvas.addEventListener('webglcontextrestored', held.onRestored);
      let set = TENANTS.get(canvas);
      if (!set) { set = new Set(); TENANTS.set(canvas, set); }
      set.add(renderer);
    } else {
      // React writes the element's `width` and `height` attributes in CSS
      // pixels on every size change, so a size that went away and came back
      // matches the record while the buffer does not.
      const drawn = held.renderer.dpr;
      const stale = !shared
        && (canvas.width !== Math.round(width * drawn) || canvas.height !== Math.round(height * drawn));
      if (stale || held.width !== width || held.height !== height || held.dpr !== dpr) {
        held.renderer.resize({ width, height, dpr });
        held.width = width;
        held.height = height;
        held.dpr = dpr;
      }
      if (held.flattenTolerance !== options.flattenTolerance) {
        held.renderer.setFlattenTolerance(options.flattenTolerance);
        held.flattenTolerance = options.flattenTolerance;
      }
      if (held.retainBudget !== options.retainBudget) {
        held.renderer.setRetainBudget(options.retainBudget);
        held.retainBudget = options.retainBudget;
      }
      if (held.imageMinification !== options.imageMinification) {
        held.renderer.setImageMinification(options.imageMinification);
        held.imageMinification = options.imageMinification;
      }
    }

    if (held.lost) return null;
    if (shared) refuseClampedBuffer(canvas);
    const { renderer } = held;
    const shaderKey = shaderKeyOf(options.shaders);
    if (shaderKey !== held.shaderKey) {
      registerShaders(renderer, options.shaders);
      held.shaderKey = shaderKey;
    }
    const tileX = tile?.x ?? null;
    const tileY = tile?.y ?? null;
    if (tileX !== held.tileX || tileY !== held.tileY) {
      renderer.setTarget(tile ? { origin: { x: tile.x, y: tile.y } } : null);
      held.tileX = tileX;
      held.tileY = tileY;
    }
    return renderer;
  };
  return {
    bind,
    paint(canvas, commands, view, size, options) {
      const renderer = bind(canvas, size, options);
      if (!renderer) return false;
      const matrix = viewToMat3(view);
      if (typeof commands === 'function') {
        renderer.withImageReads(() => renderer.render(commands(), matrix, options?.render));
      } else renderer.render(commands, matrix, options?.render);
      return true;
    },
    subscribeRestored: restored.subscribe,
    release() {
      if (held) free(held);
      held = null;
      arrival.cancel();
    },
  };
}

/** Leases held on a canvas's behalf by `paintCanvas`, one per element. */
const CANVAS_LEASES: WeakMap<HTMLCanvasElement, CanvasRendererLease> = new WeakMap();

/**
 * Paint `canvas` through a lease held for the element itself, for callers
 * with no component lifetime of their own. The renderer lives until
 * `releaseCanvasRenderer(canvas)`.
 */
export function paintCanvas(
  canvas: HTMLCanvasElement,
  commands: DrawCommand[],
  view: View,
  size: CanvasPaintSize,
): boolean {
  return ownLease(canvas).paint(canvas, commands, view, size);
}

function ownLease(canvas: HTMLCanvasElement): CanvasRendererLease {
  let lease = CANVAS_LEASES.get(canvas);
  if (!lease) {
    lease = leaseCanvasRenderer();
    CANVAS_LEASES.set(canvas, lease);
  }
  return lease;
}

/** Ready `canvas` for a {@link paintCanvas} at `size`, and answer the density it will paint at, for building the
 *  commands by. */
export function sizeForPaint(canvas: HTMLCanvasElement, size: CanvasPaintSize): number {
  return ownLease(canvas).bind(canvas, size)?.dpr ?? resolveDpr(size.dpr);
}

/** Free the renderer `paintCanvas` holds for the canvas, and every GL object
 *  it owns. The next paint creates a fresh one. Renderers a surface component
 *  holds are that component's to free, on unmount. */
export function releaseCanvasRenderer(canvas: HTMLCanvasElement): void {
  const lease = CANVAS_LEASES.get(canvas);
  if (!lease) return;
  CANVAS_LEASES.delete(canvas);
  lease.release();
}
