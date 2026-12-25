import { isDev } from '@weasel-js/react';
import { after, createKeyedEmitter, getOwn, setOwn } from '@weasel-js/registry';

type Hook = EventTarget;
type Global = { __THREE_DEVTOOLS__?: Hook; [ctor: string]: unknown };

/** Keyed by a trial's own element: two labs can hold trials with one id. */
const byTrial = createKeyedEmitter<Element, [how: string]>();

/** How long a renderer's canvas has to join a trial, for one created by three and appended after the
 *  constructor returns, or built into a host that joins the trial later. */
const RETRIES_MS = [0, 50, 250, 1000];

/** Reports `canvas` to its trial, waiting for it to join one; `done` hears whether it found one. */
function findTrial(
  canvas: Element,
  how: string,
  attempt = 0,
  done?: (found: boolean) => void,
): void {
  const trial = canvas.isConnected ? canvas.closest('[data-trial-id]') : null;
  if (trial) {
    byTrial.emit(trial, how);
    done?.(true);
    return;
  }
  const wait = RETRIES_MS[attempt + 1];
  if (wait !== undefined) after(wait, () => findTrial(canvas, how, attempt + 1, done));
  else done?.(false);
}

/** Duck-typed: the canvas may come from another realm than this module, or be an `OffscreenCanvas`. */
const isElement = (el: unknown): el is Element =>
  typeof (el as Element | undefined)?.closest === 'function';

/** Reported later rather than now, so a trial whose watch subscribes in an effect after its instrument's still hears. */
const report = (canvas: Element, how: string): void => {
  after(0, () => findTrial(canvas, how));
};

let threeInstalled = false;
/** Canvases three.js announced, which its renderer's own depth testing then says nothing more of. */
const threeCanvases = new WeakSet<object>();

/**
 * Listens for three.js renderers, in development. A `WebGLRenderer` announces
 * itself on `__THREE_DEVTOOLS__` when the page defines it, which is how the
 * three.js devtools find one; labkit defines it if nothing has, and joins it
 * if something has. Call it before any renderer is constructed — during a
 * trial's render, ahead of its instrument's effects.
 */
function installThreeWatch(): void {
  if (threeInstalled || typeof EventTarget === 'undefined') return;
  threeInstalled = true;
  const g = globalThis as Global;
  g.__THREE_DEVTOOLS__ ??= new EventTarget();
  g.__THREE_DEVTOOLS__.addEventListener('observe', (event) => {
    const el = (event as CustomEvent<{ domElement?: unknown }>).detail?.domElement;
    if (!isElement(el)) return;
    threeCanvases.add(el);
    report(el, 'a three.js renderer');
  });
}

const DEPTH_TEST = 0x0b71;
let depthInstalled = false;
/** Depth-tested canvases already reported to a trial, or announced by three, and those being looked for. */
const depthSeen = new WeakSet<object>();
const depthPending = new WeakSet<object>();

/** Reports a depth-tested canvas to its trial once; a search that finds none leaves the next call to try again. */
function depthFound(canvas: Element, how: string): void {
  if (depthSeen.has(canvas) || depthPending.has(canvas)) return;
  depthPending.add(canvas);
  // Deferred, as three announces its renderer only after turning depth testing on or building a pipeline.
  after(0, () => {
    const settle = (found: boolean): void => {
      depthPending.delete(canvas);
      if (found) depthSeen.add(canvas);
    };
    if (threeCanvases.has(canvas)) settle(true);
    else findTrial(canvas, how, 0, settle);
  });
}

/**
 * Listens for WebGL depth testing turned on, in development: what a
 * hand-written 3D view does and weasel's 2D renderer never does, though both
 * open the same context. Wraps `enable` on the WebGL context prototypes, so it
 * must run before the view's first `enable`, as {@link installThreeWatch} must.
 */
function installDepthWatch(): void {
  if (depthInstalled) return;
  depthInstalled = true;
  const g = globalThis as Global;
  for (const name of ['WebGL2RenderingContext', 'WebGLRenderingContext'] as const) {
    const proto = (g[name] as { prototype?: { enable?: (cap: number) => void } } | undefined)
      ?.prototype;
    const enable = proto?.enable;
    if (!proto || typeof enable !== 'function') continue;
    proto.enable = function (this: { canvas?: unknown }, cap: number) {
      const canvas = this.canvas;
      if (cap === DEPTH_TEST && isElement(canvas)) depthFound(canvas, 'WebGL with depth testing');
      return enable.call(this, cap);
    };
  }
}

type DepthStencil = {
  format?: string;
  depthCompare?: string;
  depthWriteEnabled?: boolean;
};
type Method = (this: object, ...args: never[]) => unknown;
type Attachment = { view?: unknown; resolveTarget?: unknown } | null | undefined;
type PassDescriptor = { colorAttachments?: Iterable<Attachment>; depthStencilAttachment?: unknown };

/** A stencil-only format, or a depth test that always passes and writes nothing, is no depth testing. */
const testsDepth = (ds: DepthStencil | undefined): boolean =>
  !!ds?.format?.startsWith('depth') &&
  (ds.depthWriteEnabled === true || (ds.depthCompare ?? 'always') !== 'always');

let gpuInstalled = false;
/** The canvas behind each texture a canvas context handed out, and behind each view of one. */
const gpuCanvasOf = new WeakMap<object, Element>();
/** Render pipelines that test depth, each once built: an async one once it resolves. */
const gpuDepthPipelines = new WeakSet<object>();
/** The canvases each render pass with a depth attachment draws into. */
const gpuPassCanvases = new WeakMap<object, Element[]>();

const isObject = (value: unknown): value is object =>
  (typeof value === 'object' || typeof value === 'function') && value !== null;

/** Replaces method `name` of `ctor`'s prototype with what `wrap` makes of it, where both exist. */
function wrapMethod(ctor: unknown, name: string, wrap: (original: Method) => Method): void {
  const proto = (ctor as { prototype?: Record<string, unknown> } | undefined)?.prototype;
  const original = getOwn(proto, name);
  if (proto && typeof original === 'function') setOwn(proto, name, wrap(original as Method));
}

/** Ties each texture a canvas context hands out, and each view of it, to its canvas. */
function wrapGpuTextures(g: Global): void {
  wrapMethod(
    g.GPUCanvasContext,
    'getCurrentTexture',
    (get) =>
      function (this: { canvas?: unknown }) {
        const texture = get.call(this);
        if (isObject(texture) && isElement(this.canvas)) gpuCanvasOf.set(texture, this.canvas);
        return texture;
      },
  );
  wrapMethod(
    g.GPUTexture,
    'createView',
    (create) =>
      function (this: object, ...args: never[]) {
        const view = create.apply(this, args);
        const canvas = gpuCanvasOf.get(this);
        if (canvas && isObject(view)) gpuCanvasOf.set(view, canvas);
        return view;
      },
  );
}

const depthDescribed = (descriptor: unknown): boolean =>
  testsDepth((descriptor as { depthStencil?: DepthStencil } | undefined)?.depthStencil);

/** Records the render pipelines that test depth; one built asynchronously counts only once it builds. */
function wrapGpuPipelines(g: Global): void {
  wrapMethod(
    g.GPUDevice,
    'createRenderPipeline',
    (create) =>
      function (this: object, descriptor: never) {
        const pipeline = create.call(this, descriptor);
        if (depthDescribed(descriptor) && isObject(pipeline)) gpuDepthPipelines.add(pipeline);
        return pipeline;
      },
  );
  wrapMethod(
    g.GPUDevice,
    'createRenderPipelineAsync',
    (create) =>
      function (this: object, descriptor: never) {
        const made = create.call(this, descriptor);
        const pending = made as PromiseLike<unknown> | undefined;
        if (!depthDescribed(descriptor) || typeof pending?.then !== 'function') return made;
        return pending.then((pipeline) => {
          if (isObject(pipeline)) gpuDepthPipelines.add(pipeline);
          return pipeline;
        });
      },
  );
}

/** `descriptor`, or where it has a depth attachment and color attachments in an iterable other than an array, a copy
 *  holding them in one: WebGPU consumes the iterable, which may be one-shot, and the watch reads it too. */
function withListedAttachments(
  descriptor: PassDescriptor | undefined,
): PassDescriptor | undefined {
  const listed = descriptor?.colorAttachments;
  if (!descriptor?.depthStencilAttachment || !listed || Array.isArray(listed)) return descriptor;
  return { ...descriptor, colorAttachments: [...listed] };
}

/** The canvases behind a render pass's color attachments, when it has a depth attachment. */
function passCanvases(descriptor: PassDescriptor | undefined): Element[] {
  const canvases: Element[] = [];
  if (!descriptor?.depthStencilAttachment || !descriptor.colorAttachments) return canvases;
  for (const attachment of descriptor.colorAttachments) {
    for (const target of [attachment?.view, attachment?.resolveTarget]) {
      const canvas = isObject(target) ? gpuCanvasOf.get(target) : undefined;
      if (canvas) canvases.push(canvas);
    }
  }
  return canvases;
}

/**
 * The WebGPU counterpart of {@link installDepthWatch}. A pipeline belongs to a
 * device rather than a canvas, so a canvas counts once a render pass drawing
 * into it, with a depth attachment, sets a pipeline that tests depth. Wraps
 * `GPUCanvasContext.getCurrentTexture`, `GPUTexture.createView`,
 * `GPUDevice.createRenderPipeline[Async]`, `GPUCommandEncoder.beginRenderPass`,
 * and `GPURenderPassEncoder.setPipeline`.
 */
function installGpuDepthWatch(): void {
  if (gpuInstalled) return;
  gpuInstalled = true;
  const g = globalThis as Global;
  wrapGpuTextures(g);
  wrapGpuPipelines(g);
  wrapMethod(
    g.GPUCommandEncoder,
    'beginRenderPass',
    (begin) =>
      function (this: object, given: never) {
        const descriptor = withListedAttachments(given as PassDescriptor | undefined);
        const pass = begin.call(this, descriptor as never);
        const canvases = passCanvases(descriptor);
        if (canvases.length > 0 && isObject(pass)) gpuPassCanvases.set(pass, canvases);
        return pass;
      },
  );
  wrapMethod(
    g.GPURenderPassEncoder,
    'setPipeline',
    (set) =>
      function (this: object, pipeline: never) {
        const canvases = gpuPassCanvases.get(this);
        if (canvases && isObject(pipeline) && gpuDepthPipelines.has(pipeline)) {
          for (const canvas of canvases) depthFound(canvas, 'WebGPU with depth testing');
        }
        return set.call(this, pipeline);
      },
  );
}

/** Starts watching for 3D views drawn by hand — three.js renderers, raw WebGL and raw WebGPU — in
 *  development. */
export function install3dWatch(): void {
  if (!isDev()) return;
  installThreeWatch();
  installDepthWatch();
  installGpuDepthWatch();
}

/** Calls `found` with how, whenever a three.js renderer or a depth-tested WebGL or WebGPU canvas draws
 *  into the DOM of the trial whose element is `trial`, and no trial inside it. */
export function watch3d(trial: Element, found: (how: string) => void): () => void {
  return byTrial.subscribe(trial, found);
}
