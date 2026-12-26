/**
 * The parity suite's harness: one WebGL renderer and one WebGPU renderer of
 * the same size and density, each drawing the same commands to a canvas of
 * its own, read back as premultiplied RGBA bytes with rows top-down, and
 * compared channel by channel.
 *
 * Both backends have to draw on one GPU (`requireGpu`). On SwiftShader,
 * which headless Chromium gives both unless launched with `--enable-gpu`,
 * they part at edges for reasons that are not the renderer's: it snaps
 * vertices to 1/16 px, so an edge within 1/32 px of a row of pixel centers
 * lands on it and the fill rule's tie-break decides the row, and that rule
 * runs bottom-up on WebGL's framebuffer and top-down on WebGPU's; and it clips
 * geometry to the viewport for real, so a retained tile's viewport, which
 * WebGPU clamps to the scratch buffer, cuts the triangles crossing its edge at
 * new snapped vertices (2026-11-06: 14 pixels on a stroke, and 1 at a tile
 * seam, each matching on the GPU). On one GPU multisampled edge pixels still
 * part, by up to 57 levels, so multisampled canvases are compared away from
 * edges.
 */
import type { TestContext } from 'vitest';
import type { GlMat3 } from '@weasel-js/geom';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { forgetRendererDevice, requestRendererDevice } from '../gpu/webgpu/requestRendererDevice';
import { BufferUsage, MapMode } from '../gpu/webgpu/flags';
import { readRgba } from '../gpu/webgl/glTargets';
import { configureCanvas } from '../gpu/webgpu/openWebGPU';
import { sameGpu, type Rasterizers } from './sameGpu';

/** How far one channel may differ between the backends. */
export const TOLERANCE = 2;

export interface ParitySize {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  /** Multisample both canvases. Default false. */
  readonly antialias?: boolean;
}

export interface Backends {
  readonly gl: WeaselRenderer;
  readonly gpu: WeaselRenderer;
  readonly glContext: WebGL2RenderingContext;
  readonly canvas: HTMLCanvasElement;
  readonly device: GPUDevice;
  readonly width: number;
  readonly height: number;
}

/** What a comparison found: the largest channel difference, how many pixels
 *  differ past `TOLERANCE`, and the first few of those, WebGL then WebGPU. */
export interface Diff {
  readonly max: number;
  readonly over: number;
  readonly compared: number;
  readonly first: readonly string[];
}

let device: { opening: Promise<GPUDevice>; request: Promise<GPUDevice | null>; listening: AbortController } | null = null;

/** One device's share of the harness. */
interface DeviceRecord {
  /** What the device raised outside any scope, and its loss. A scope's own error rejects that scope. */
  readonly errors: string[];
  /** Settles once the last frame queued on the device has, either way: the next frame waits for it, since WebGPU
   *  gives an uncaptured error no frame to belong to. */
  tail: Promise<void>;
  /** How many frames are queued on the device or drawing. */
  frames: number;
}

/** Every device's record, made on first use: a test may hand a frame a device `parityDevice` never opened. */
const records = new Map<GPUDevice, DeviceRecord>();

function recordOf(gpu: GPUDevice): DeviceRecord {
  let record = records.get(gpu);
  if (!record) {
    record = { errors: [], tail: Promise.resolve(), frames: 0 };
    records.set(gpu, record);
  }
  return record;
}

/** The shared device, every uncaptured error it raises collected for `takeErrors`,
 *  and requested again once it is lost. */
export function parityDevice(): Promise<GPUDevice> {
  if (device) return device.opening;
  const request = requestRendererDevice();
  const listening = new AbortController();
  const forget = (): void => {
    listening.abort();
    if (device?.opening === opening) device = null;
  };
  const opening = openDevice(request, listening.signal, forget).catch((err: unknown) => {
    forget();
    throw err;
  });
  device = { opening, request, listening };
  return opening;
}

/** `forget` stops listening to this open's device once it is lost, and drops
 *  its promise from the cache, only that promise: a later open may hold the
 *  cache by then. */
async function openDevice(request: Promise<GPUDevice | null>, listening: AbortSignal, forget: () => void): Promise<GPUDevice> {
  const gpu = await request;
  if (!gpu) throw new Error('no WebGPU device: the browser project launches Chromium with --enable-unsafe-webgpu');
  gpu.addEventListener('uncapturederror', (e) => {
    const { message } = (e as GPUUncapturedErrorEvent).error;
    // The browser's own copy into the canvas, which headless Chromium without
    // the GPU attempts into a texture it cannot make.
    if (!message.includes('CopyTextureForBrowser')) recordOf(gpu).errors.push(`uncaptured: ${message}`);
  }, { signal: listening });
  void gpu.lost.then((info) => {
    // A device released before its loss arrived is no case's to report.
    if (!listening.aborted && info.reason !== 'destroyed') recordOf(gpu).errors.push(`device lost: ${info.message}`);
    forget();
  });
  return gpu;
}

/** The WebGPU errors no scope caught since the last call, from every device. */
export function takeErrors(): string[] {
  return [...records.values()].flatMap((record) => record.errors.splice(0));
}

/** `err`, with the GPU errors found beside it as its cause where it names none. */
function withCause(err: unknown, gpuErrors: readonly string[]): unknown {
  if (gpuErrors.length > 0 && err instanceof Error && err.cause === undefined) err.cause = new Error(gpuErrors.join(' | '));
  return err;
}

/** What each backend draws on. */
export async function rasterizers(): Promise<Rasterizers> {
  const gpuDevice = await parityDevice();
  const gl = openGlContext(document.createElement('canvas'));
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const a = gpuDevice.adapterInfo;
  return {
    gl: { name, unmasked: info !== null },
    gpu: { name: [a.vendor, a.architecture, a.description].filter(Boolean).join(' '), vendor: a.vendor },
  };
}

/** Skip the test, naming both, unless WebGL and WebGPU are known to draw on
 *  one GPU: a pair the names leave in doubt is skipped rather than compared.
 *  Two GPUs of one vendor pass, since the names cannot tell them apart. */
export async function requireGpu(ctx: TestContext): Promise<void> {
  const drawing = await rasterizers();
  if (sameGpu(drawing)) return;
  const { gl, gpu } = drawing;
  ctx.skip(`parity needs one GPU known to be under both backends; WebGL: ${gl.name || 'unnamed'}${gl.unmasked ? '' : ' (masked)'}; WebGPU: ${gpu.name || 'unnamed'}`);
}

/** Scope the GPU calls issued synchronously by `fn`, and reject with the
 *  validation error they raise. What `fn` throws comes first, that error its cause. */
export async function scoped<T>(gpu: GPUDevice, label: string, fn: () => T | Promise<T>): Promise<T> {
  gpu.pushErrorScope('validation');
  let result: Promise<T>;
  try {
    result = Promise.resolve(fn());
  } catch (err) {
    result = Promise.reject(err);
  }
  const [outcome, scope] = await Promise.allSettled([result, gpu.popErrorScope()]);
  const invalid = scope.status === 'fulfilled' && scope.value ? `${label}: ${scope.value.message}` : null;
  if (outcome.status === 'rejected') throw withCause(outcome.reason, invalid ? [invalid] : []);
  if (scope.status === 'rejected') throw scope.reason;
  if (invalid) throw new Error(invalid);
  return outcome.value;
}

function openGlContext(canvas: HTMLCanvasElement, antialias?: boolean): WebGL2RenderingContext {
  const context = canvas.getContext('webgl2', { stencil: true, antialias, preserveDrawingBuffer: true });
  if (!context) throw new Error('parity: the canvas would not open a WebGL2 context');
  return context;
}

interface OpeningBackend {
  readonly glContext: WebGL2RenderingContext;
  readonly canvas: HTMLCanvasElement;
  gl?: WeaselRenderer;
  gpu?: WeaselRenderer;
}

const opened = new Set<OpeningBackend>();
/** The WebGPU canvases of disposed pairs, each pair having one of its own. */
const closed = new WeakSet<HTMLCanvasElement>();
let teardownGeneration = 0;

/** Let go of everything `b` holds, whatever part of it throws, and return what was thrown. */
function disposeBackend(b: OpeningBackend): unknown[] {
  if (!opened.delete(b)) return [];
  closed.add(b.canvas);
  const thrown: unknown[] = [];
  const steps = [
    () => b.gl?.dispose(),
    () => b.gpu?.dispose(),
    () => b.glContext.getExtension('WEBGL_lose_context')?.loseContext(),
  ];
  for (const step of steps) {
    try {
      step();
    } catch (err) {
      thrown.push(err);
    }
  }
  return thrown;
}

function requireOpen(generation: number): void {
  if (generation !== teardownGeneration) throw new Error('parity: backends closed during setup');
}

export async function openBackends({ width, height, dpr, antialias = false }: ParitySize): Promise<Backends> {
  const generation = teardownGeneration;
  const gpuDevice = await parityDevice();
  requireOpen(generation);
  const glCanvas = document.createElement('canvas');
  glCanvas.width = Math.round(width * dpr);
  glCanvas.height = Math.round(height * dpr);
  const glContext = openGlContext(glCanvas, antialias);
  const canvas = document.createElement('canvas');
  const built: OpeningBackend = { glContext, canvas };
  opened.add(built);
  try {
    const b = await scoped(gpuDevice, 'building the renderer', (): Backends => {
      const gl = new WeaselRenderer({ gl: glContext, canvas: glCanvas, width, height, dpr });
      built.gl = gl;
      const gpu = new WeaselRenderer({ gpu: { device: gpuDevice, canvas, antialias }, width, height, dpr });
      built.gpu = gpu;
      return {
        gl, gpu, glContext, canvas, device: gpuDevice,
        get width() { return glContext.drawingBufferWidth; },
        get height() { return glContext.drawingBufferHeight; },
      };
    });
    requireOpen(generation);
    return b;
  } catch (err) {
    // The build's own error is the one to report, not what disposing the half-built pair threw.
    disposeBackend(built);
    throw err;
  }
}

/** End a case: dispose all backend pairs, including those still awaiting validation, and drop the GPU errors
 *  nothing took, then throw what disposing threw. */
export function closeBackends(): void {
  teardownGeneration++;
  const thrown = [...opened].flatMap(disposeBackend);
  for (const [gpu, record] of records) {
    record.errors.length = 0;
    if (record.frames === 0) records.delete(gpu);
  }
  if (thrown.length === 1) throw thrown[0];
  if (thrown.length > 1) throw new AggregateError(thrown, `parity: closing the backends threw ${thrown.length} errors`);
}

/** Destroy the shared device, once a file is done with it. */
export function releaseDevice(): void {
  const held = device;
  device = null;
  if (!held) return;
  held.listening.abort();
  forgetRendererDevice(held.request);
  void held.opening.then((gpu) => {
    records.delete(gpu);
    gpu.destroy();
  }, () => {});
}

function readGl(gl: WebGL2RenderingContext, width: number, height: number): Uint8Array {
  const px = new Uint8Array(width * height * 4);
  readRgba(gl, { x: 0, y: 0, width, height }, px);
  const out = new Uint8Array(px.length);
  const row = width * 4;
  for (let y = 0; y < height; y++) out.set(px.subarray((height - 1 - y) * row, (height - y) * row), y * row);
  return out;
}

/** The canvas texture, read before the task ends and it is shown. */
async function readGpu(b: Backends, width: number, height: number): Promise<Uint8Array> {
  const context = b.canvas.getContext('webgpu') as GPUCanvasContext;
  const texture = context.getCurrentTexture();
  const stride = Math.ceil((width * 4) / 256) * 256;
  const buffer = b.device.createBuffer({ size: stride * height, usage: BufferUsage.COPY_DST | BufferUsage.MAP_READ });
  try {
    const encoder = b.device.createCommandEncoder();
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: stride }, [width, height]);
    b.device.queue.submit([encoder.finish()]);
    await buffer.mapAsync(MapMode.READ);
    const mapped = new Uint8Array(buffer.getMappedRange());
    const out = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) out.set(mapped.subarray(y * stride, y * stride + width * 4), y * width * 4);
    buffer.unmap();
    return out;
  } finally {
    buffer.destroy();
  }
}

/** Whether pixel `p` of `a` matches its neighbors within the canvas. */
function interior(a: Uint8Array, p: number, width: number, height: number): boolean {
  const x = p % width;
  const y = Math.floor(p / width);
  for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
      const q = (ny * width + nx) * 4;
      for (let c = 0; c < 4; c++) if (a[q + c] !== a[p * 4 + c]) return false;
    }
  }
  return true;
}

/** Compare every pixel, or with `interiorOnly` those whose WebGL neighbors all match them. */
export function diff(a: Uint8Array, b: Uint8Array, width: number, interiorOnly = false): Diff {
  if (a.length !== b.length) {
    throw new Error(`parity: the readbacks differ in size (${a.length} and ${b.length} bytes)`);
  }
  let max = 0;
  let over = 0;
  let compared = 0;
  const first: string[] = [];
  const height = a.length / 4 / width;
  for (let i = 0; i < a.length; i += 4) {
    const p = i / 4;
    if (interiorOnly && !interior(a, p, width, height)) continue;
    compared++;
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a[i + c] - b[i + c]));
    max = Math.max(max, d);
    if (d <= TOLERANCE) continue;
    over++;
    if (first.length < 8) first.push(`${p % width},${Math.floor(p / width)}: ${a.subarray(i, i + 4).join(' ')} / ${b.subarray(i, i + 4).join(' ')}`);
  }
  return { max, over, compared, first };
}

/** Render `commands` on both backends: what each canvas holds, rows top-down. */
export async function renderEach(b: Backends, commands: DrawCommand[], view?: GlMat3): Promise<{ gl: Uint8Array; gpu: Uint8Array }> {
  const { gl, gpu } = await renderFrame(b, commands, view);
  return { gl, gpu };
}

/** Draw and read back one frame, failing it on any GPU error its device raised: a pipeline the renderer had refused
 *  arrives uncaptured, past the frame's own scope. Frames on one device take turns, each drawing only once the one
 *  before it has settled and taken its errors. */
async function renderFrame(b: Backends, commands: DrawCommand[], view?: GlMat3) {
  const record = recordOf(b.device);
  const turn = record.tail;
  let settle!: () => void;
  record.tail = new Promise<void>((resolve) => { settle = resolve; });
  record.frames++;
  try {
    await turn;
    requireUnclosed(b);
    let frame: Awaited<ReturnType<typeof drawFrame>>;
    try {
      frame = await drawFrame(b, commands, view);
    } catch (err) {
      requireUnclosed(b, err);
      throw withCause(err, record.errors.splice(0));
    }
    // What the device holds now may be the next case's.
    requireUnclosed(b);
    const raised = record.errors.splice(0);
    if (raised.length > 0) throw new Error(`parity: the frame raised WebGPU errors: ${[...new Set(raised)].join(' | ')}`);
    return frame;
  } finally {
    record.frames--;
    settle();
  }
}

/** Refuse a frame on a pair `closeBackends` disposed, `cause` being what the frame threw, if anything. */
function requireUnclosed(b: Backends, cause?: unknown): void {
  if (closed.has(b.canvas)) throw new Error('parity: cannot render on a closed pair of backends', { cause });
}

function drawFrame(b: Backends, commands: DrawCommand[], view?: GlMat3) {
  return scoped(b.device, 'the frame', async () => {
    b.gl.render(commands, view);
    // Headless Chromium hands an off-screen canvas an invalid texture on every
    // frame after its first until the context is configured again; the
    // renderer draws into a buffer of its own, which that leaves alone.
    configureCanvas(b.canvas.getContext('webgpu') as GPUCanvasContext, b.device);
    b.gpu.render(commands, view);
    const { width, height } = b.canvas;
    const { drawingBufferWidth, drawingBufferHeight } = b.glContext;
    if (width !== drawingBufferWidth || height !== drawingBufferHeight) {
      throw new Error(`parity: the drawing buffers differ in size (WebGL ${drawingBufferWidth}×${drawingBufferHeight}, WebGPU ${width}×${height})`);
    }
    if (width === 0 || height === 0) throw new Error(`parity: cannot read a zero-area drawing buffer (${width}×${height})`);
    const gl = readGl(b.glContext, width, height);
    const gpu = await readGpu(b, width, height);
    return { gl, gpu, width };
  });
}

/** Render `commands` on both backends and compare what each canvas holds. */
export async function renderBoth(b: Backends, commands: DrawCommand[], view?: GlMat3, interiorOnly = false): Promise<Diff> {
  const { gl, gpu, width } = await renderFrame(b, commands, view);
  return diff(gl, gpu, width, interiorOnly);
}

/** The line a failure prints, and every case logs, so a run's log is the parity table. */
export function report(name: string, d: Diff, gpuErrors: readonly string[] = takeErrors()): string {
  const line = `parity ${name}: max ${d.max}, ${d.over} pixel(s) past ${TOLERANCE}`
    + (d.compared === 0 ? '; no pixels compared' : '')
    + (d.first.length ? `; first ${d.first.join('; ')}` : '')
    + (gpuErrors.length ? `; WebGPU errors: ${[...new Set(gpuErrors)].slice(0, 4).join(' | ')}` : '');
  console.warn(line);
  if (d.compared === 0 || gpuErrors.length > 0) throw new Error(line);
  return line;
}
