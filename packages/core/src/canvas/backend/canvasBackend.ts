/**
 * Which GPU API a canvas paints with. A canvas holds one kind of context for
 * its whole life, so the choice is made once, when its first renderer is built.
 */
import { paintDrawKindRegistry, programSourceRegistry, requestRendererDevice, type RendererBackend } from '@weasel-js/renderer';
import { after, createEmitter } from '@weasel-js/registry';

/**
 * `'webgl2'`, `'webgpu'`, or `'auto'`: WebGPU where a device is available and
 * every program registered so far has WGSL, WebGL 2 otherwise. A canvas that
 * asks for `'webgpu'` where there is no device paints nothing. A tile of a
 * shared canvas (`CanvasPaintOptions.tile`) always paints with WebGL 2: each
 * WebGPU renderer keeps a buffer of its own and presents all of it, which
 * would erase its co-tenants. So a canvas that already paints with WebGPU
 * paints no tile: it cannot open WebGL 2 any more.
 */
export type CanvasBackend = RendererBackend | 'auto';

/** What a canvas paints with, or why it cannot yet. */
export type BackendChoice =
  | { kind: 'webgl2' }
  | { kind: 'webgpu'; device: GPUDevice; fallback: boolean }
  | { kind: 'wait'; ready: Promise<unknown> }
  | { kind: 'refuse'; reason: string }
  /** A tile cannot paint here, though the canvas painted whole still can. */
  | { kind: 'refuse-tile'; reason: string };

type DeviceState =
  | { status: 'pending'; ready: Promise<unknown> }
  | { status: 'ready'; device: GPUDevice }
  /** No device, as of `at`: asked again once {@link NONE_RETRY_MS} have passed. */
  | { status: 'none'; at: number };

/** How long an answer of no device stands. No adapter is also the answer while a lost GPU restarts. */
const NONE_RETRY_MS = 1000;

let deviceState: DeviceState | null = null;

const deviceLosses = createEmitter();

/** Run `fn` when the device renderers paint with is lost. Returns an unsubscribe. One reaction on
 *  the device serves every subscriber, since a reaction holds what it closes over while the device lives. */
export const subscribeDeviceLost = deviceLosses.subscribe;

function rendererDevice(): DeviceState {
  if (deviceState && !(deviceState.status === 'none' && performance.now() - deviceState.at >= NONE_RETRY_MS)) return deviceState;
  const ready = requestRendererDevice().then(
    (device) => {
      deviceState = device ? { status: 'ready', device } : { status: 'none', at: performance.now() };
      void device?.lost.then(() => {
        if (deviceState?.status === 'ready' && deviceState.device === device) deviceState = null;
        deviceLosses.emit();
      });
    },
    () => { deviceState = { status: 'none', at: performance.now() }; },
  );
  const pending: DeviceState = { status: 'pending', ready };
  deviceState = pending;
  return pending;
}

/** Stop handing out `device`, which a renderer found lost before the device's loss reaction ran. */
export function forgetLostDevice(device: GPUDevice | undefined): void {
  if (device !== undefined && deviceState?.status === 'ready' && deviceState.device === device) deviceState = null;
}

/** The kind each canvas took when its first renderer was built. */
const CHOSEN: WeakMap<HTMLCanvasElement, RendererBackend> = new WeakMap();

/** Record that `canvas` paints with `backend` from now on. */
export function rememberBackend(canvas: HTMLCanvasElement, backend: RendererBackend): void {
  CHOSEN.set(canvas, backend);
}

/** What `canvas` paints with, or undefined before its first renderer is built. */
export function canvasPaintsWith(canvas: HTMLCanvasElement): RendererBackend | undefined {
  return CHOSEN.get(canvas);
}

/** Whether every program registered so far carries WGSL, the ones paint kinds declare included. */
export function everyProgramHasWgsl(): boolean {
  return programSourceRegistry.entries().every((e) => e.value.wgsl !== undefined)
    && paintDrawKindRegistry.entries().every((e) => Object.values(e.value.programs ?? {}).every((p) => p.wgsl !== undefined));
}

/** What `canvas` paints with when it asks for `asked`. */
export function chooseBackend(canvas: HTMLCanvasElement, asked: CanvasBackend, shared: boolean): BackendChoice {
  const chosen = CHOSEN.get(canvas);
  if (shared && chosen === 'webgpu') {
    return { kind: 'refuse-tile', reason: 'it paints with WebGPU, which cannot paint a tile of a shared canvas' };
  }
  const want = chosen ?? (shared ? 'webgl2' : asked);
  if (want === 'webgl2') return { kind: 'webgl2' };
  const state = rendererDevice();
  if (state.status === 'pending') return { kind: 'wait', ready: state.ready };
  if (state.status === 'none') {
    if (want === 'auto') return { kind: 'webgl2' };
    // One that already painted with WebGPU lost its device, as in a GPU restart: it asks again once that answer lapses.
    if (chosen === 'webgpu') {
      const left = Math.max(0, NONE_RETRY_MS - (performance.now() - state.at));
      return { kind: 'wait', ready: new Promise((resolve) => { after(left, () => { resolve(undefined); }); }) };
    }
    return { kind: 'refuse', reason: 'WebGPU is unavailable here' };
  }
  if (want === 'auto' && !everyProgramHasWgsl()) return { kind: 'webgl2' };
  return { kind: 'webgpu', device: state.device, fallback: want === 'auto' };
}

