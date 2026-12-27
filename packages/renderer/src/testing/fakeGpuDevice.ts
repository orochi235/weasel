/**
 * A stand-in `GPUDevice` for jsdom tests of the WebGPU layer: every object it
 * hands out records what was called on it, and nothing draws. Tests read
 * which buffers and textures were destroyed, what each encoder encoded, and
 * steer the promises a real device settles (`lose`, `failMaps`, `failPipelines`,
 * `failModules`).
 */

import { TextureUsage } from '../gpu/webgpu/flags';
import { fakeMappings, type FakeBufferStore } from './fakeMapping';
import { recordedArg, recordedDescriptor } from './recordedArg';
import { NOT_METHODS } from './standInKeys';

export interface FakeGpuObject {
  readonly label: string;
  readonly desc: Record<string, unknown>;
  destroyed: boolean;
}

export interface FakeRenderPass {
  /** The pass's descriptor as it stood when the pass began, its views the ones it was given. */
  readonly desc: GPURenderPassDescriptor;
  /** This pass's own calls, each also in `passCalls`. */
  readonly calls: unknown[][];
}

export interface FakeGpuDevice {
  readonly device: GPUDevice;
  /** The context of `canvas`, opened on the device's own canvas. */
  readonly context: GPUCanvasContext;
  readonly canvas: { width: number; height: number };
  /** The one context a canvas opens, as `getContext('webgpu')` answers: its `configured` says whether a renderer
   *  holds it configured. */
  contextOf(canvas: { width: number; height: number }): GPUCanvasContext;
  readonly buffers: FakeGpuObject[];
  readonly textures: FakeGpuObject[];
  /** Each render pass encoder's calls, in order, as `[method, ...args]`. */
  readonly passCalls: unknown[][];
  /** Each render pass begun, in order. */
  readonly passes: FakeRenderPass[];
  /** Settle `device.lost`. */
  lose(reason?: string): void;
  present(): void;
  /** Reject every later `mapAsync`, as a lost or destroyed device does. */
  failMaps: boolean;
  /** Report an error for every later pipeline made: a validation error for `true`, else one of the filter named. */
  failPipelines: boolean | GPUErrorFilter;
  /** Report a compile error for every later shader module made, and refuse every pipeline made from one. */
  failModules: boolean;
}

export function fakeGpuDevice(width = 64, height = 64): FakeGpuDevice {
  const buffers: FakeGpuObject[] = [];
  const textures: FakeGpuObject[] = [];
  const passCalls: unknown[][] = [];
  const passes: FakeRenderPass[] = [];
  let isLost = false;
  let settleLost!: (info: GPUDeviceLostInfo) => void;
  const lost = new Promise<GPUDeviceLostInfo>((resolve) => { settleLost = resolve; });
  const lose = (reason: GPUDeviceLostReason, message: string): void => {
    isLost = true;
    mappings.abortPending();
    settleLost({ reason, message });
  };
  const state: { failMaps: boolean; failPipelines: boolean | GPUErrorFilter; failModules: boolean } = {
    failMaps: false, failPipelines: false, failModules: false,
  };
  const { raise, uncaptured, ...errors } = fakeErrors(() => isLost);
  const mappings = fakeMappings(
    () => (isLost || state.failMaps ? 'lost' : null),
    (message) => raise('validation', { message: `mapAsync: ${message}` }),
  );

  /** Each buffer's bytes, for the queue to write. */
  const stores = new WeakMap<GPUBuffer, FakeBufferStore>();
  const buffer = (given: GPUBufferDescriptor) => {
    const desc = recordedDescriptor(given);
    const record: FakeGpuObject = { label: desc.label ?? 'buffer', desc: { ...desc }, destroyed: false };
    const store = mappings.open(desc, () => record.destroyed);
    buffers.push(record);
    const made = Object.assign(store.mapping, {
      label: desc.label ?? '', size: desc.size, usage: desc.usage,
      destroy: () => {
        record.destroyed = true;
        store.release();
      },
    }) as unknown as GPUBuffer;
    stores.set(made, store);
    return made;
  };

  const writeBuffer = (target: GPUBuffer, offset: number, data: BufferSource, dataOffset = 0, size?: number): void => {
    const bytes = writtenBytes(data, dataOffset, size);
    // A lost device takes the write as a no-op.
    if (isLost) return;
    const store = stores.get(target);
    const refused = store ? store.write(offset, bytes) : 'the buffer is not of this device';
    if (refused !== null) raise('validation', { message: `writeBuffer: ${refused}` } as GPUError);
  };

  const texture = (desc: GPUTextureDescriptor): GPUTexture => {
    const made = fakeTexture(desc);
    textures.push(made.record);
    return made.texture;
  };

  const renderPass = (desc: GPURenderPassDescriptor) => {
    const calls: unknown[][] = [];
    passes.push({ desc: recordedDescriptor(desc), calls });
    return new Proxy({}, {
      get: (_, method: string | symbol) => (typeof method !== 'string' || NOT_METHODS.has(method)
        ? undefined
        : (...args: unknown[]) => {
          const call = [method, ...args.map(recordedArg)];
          calls.push(call);
          passCalls.push(call);
        }),
    }) as GPURenderPassEncoder;
  };

  const device = {
    limits: { maxBufferSize: 256 * 1024 * 1024, maxTextureDimension2D: 8192, minUniformBufferOffsetAlignment: 256 },
    adapterInfo: { vendor: '', architecture: '', device: '', description: 'fake device' },
    lost,
    queue: { writeBuffer, writeTexture() {}, copyExternalImageToTexture() {}, submit() {} },
    createBuffer: buffer,
    createTexture: texture,
    createSampler: () => ({}),
    createBindGroupLayout: () => ({}),
    createBindGroup: () => ({}),
    createPipelineLayout: () => ({}),
    createShaderModule: () => {
      const messages = state.failModules ? [{ type: 'error', lineNum: 1, linePos: 1, message: 'unresolved identifier' }] : [];
      return { broken: state.failModules, getCompilationInfo: () => Promise.resolve({ messages }) };
    },
    createRenderPipeline: (desc: GPURenderPipelineDescriptor) => {
      if (state.failPipelines) {
        raise(state.failPipelines === true ? 'validation' : state.failPipelines, { message: 'invalid pipeline' } as GPUError);
      } else if (brokenStage(desc)) raise('validation', { message: 'invalid pipeline' });
      return { getBindGroupLayout: () => ({}) };
    },
    ...errors,
    get onuncapturederror() { return uncaptured.handler(); },
    set onuncapturederror(handler) { uncaptured.handle(handler, this as unknown as GPUDevice); },
    destroy: () => {
      mappings.unmapAll();
      lose('destroyed', 'destroyed');
    },
    createCommandEncoder: () => ({
      beginRenderPass: renderPass,
      copyTextureToBuffer() {}, copyTextureToTexture() {},
      finish: () => ({}),
    }),
  } as unknown as GPUDevice;

  const { contextOf, present } = fakeContexts(texture);
  const canvas = { width, height };
  const context = contextOf(canvas);

  return {
    device, context, contextOf, canvas, buffers, textures, passCalls, passes, present,
    lose: (reason = 'unknown') => lose(reason as GPUDeviceLostReason, 'lost'),
    get failMaps() { return state.failMaps; },
    set failMaps(v) { state.failMaps = v; },
    get failPipelines() { return state.failPipelines; },
    set failPipelines(v) { state.failPipelines = v; },
    get failModules() { return state.failModules; },
    set failModules(v) { state.failModules = v; },
  };
}

/** A texture made from `desc`, and its record. */
function fakeTexture(given: GPUTextureDescriptor): { texture: GPUTexture; record: FakeGpuObject } {
  // Read only from the copy: a dictionary of any class is copied whole, and an extent that can be iterated only once
  // is spent in making it.
  const desc = recordedDescriptor(given);
  const record: FakeGpuObject = { label: desc.label ?? 'texture', desc: { ...desc }, destroyed: false };
  const { size } = desc;
  const [width, height = 1, depthOrArrayLayers = 1] = Symbol.iterator in size
    ? Array.from(size)
    : [size.width, size.height, size.depthOrArrayLayers];
  const texture = {
    label: desc.label ?? '', width, height, depthOrArrayLayers, format: desc.format, usage: desc.usage,
    sampleCount: desc.sampleCount ?? 1, mipLevelCount: desc.mipLevelCount ?? 1, dimension: desc.dimension ?? '2d',
    createView: (view?: GPUTextureViewDescriptor) => ({ texture: record, desc: view && recordedDescriptor(view) }),
    destroy: () => { record.destroyed = true; },
  } as unknown as GPUTexture;
  return { texture, record };
}

/**
 * The bytes a queue write takes from `data`: counted in its elements for a typed array, else in bytes, as
 * `GPUQueue.writeBuffer` counts them, and refused as it refuses a range past `data` or not a multiple of 4 bytes.
 */
function writtenBytes(data: BufferSource, dataOffset: number, size: number | undefined): Uint8Array {
  const view = ArrayBuffer.isView(data) ? data : new Uint8Array(data);
  const unit = 'BYTES_PER_ELEMENT' in view ? (view as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT : 1;
  const length = view.byteLength / unit;
  const count = size ?? length - dataOffset;
  if (dataOffset < 0 || count < 0 || dataOffset + count > length) {
    throw new DOMException('writeBuffer: the range is past the data', 'OperationError');
  }
  if ((count * unit) % 4 !== 0) throw new DOMException('writeBuffer: the size is not a multiple of 4 bytes', 'OperationError');
  return new Uint8Array(view.buffer, view.byteOffset + dataOffset * unit, count * unit);
}

/** Whether any stage of `desc` takes a module that failed to compile. */
const brokenStage = (desc: GPURenderPipelineDescriptor): boolean => [desc.vertex, desc.fragment]
  .some((stage) => (stage?.module as { broken?: boolean } | undefined)?.broken === true);

/** A device's error scopes, and the events for what no scope takes. A lost device raises nothing. */
function fakeErrors(isLost: () => boolean) {
  const scopes: { filter: GPUErrorFilter; error: GPUError | null }[] = [];
  const events = new EventTarget();
  let handler: GPUDevice['onuncapturederror'] = null;
  let owner: GPUDevice;
  const callHandler = (event: Event): void => { handler?.call(owner, event as GPUUncapturedErrorEvent); };
  return {
    /** What `onuncapturederror` holds, called among the listeners in the place it was first set. */
    uncaptured: {
      handler: () => handler,
      handle(next: GPUDevice['onuncapturederror'], device: GPUDevice): void {
        handler = typeof next === 'function' ? next : null;
        owner = device;
        if (handler) events.addEventListener('uncapturederror', callHandler);
        else events.removeEventListener('uncapturederror', callHandler);
      },
    },
    raise(filter: GPUErrorFilter, error: GPUError): void {
      if (isLost()) return;
      const scope = scopes.filter((s) => s.filter === filter).at(-1);
      if (scope) scope.error ??= error;
      else events.dispatchEvent(Object.assign(new Event('uncapturederror'), { error }));
    },
    pushErrorScope: (filter: GPUErrorFilter): void => { scopes.push({ filter, error: null }); },
    popErrorScope: (): Promise<GPUError | null> => (scopes.length === 0
      ? Promise.reject(new DOMException('no error scope to pop', 'OperationError'))
      : Promise.resolve(scopes.pop()?.error ?? null)),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };
}

function fakeContexts(make: (descriptor: GPUTextureDescriptor) => GPUTexture) {
  const presents = new Set<() => void>();
  const contexts = new WeakMap<object, GPUCanvasContext>();
  const contextOf = (canvas: { width: number; height: number }): GPUCanvasContext => {
    const known = contexts.get(canvas);
    if (known) return known;
    let configuration: GPUCanvasConfiguration | null = null;
    let current: GPUTexture | null = null;
    const drop = (): void => {
      current?.destroy();
      current = null;
      presents.delete(drop);
    };
    const state = {
      canvas,
      get configured() { return configuration !== null; },
      configure(descriptor: GPUCanvasConfiguration) {
        drop();
        configuration = recordedDescriptor(descriptor);
      },
      unconfigure() {
        drop();
        configuration = null;
      },
      getCurrentTexture: () => {
        if (!configuration) throw new DOMException('canvas is unconfigured', 'InvalidStateError');
        const { width, height } = canvas;
        if (current && (current.width !== width || current.height !== height)) drop();
        if (!current) {
          current = make({
            label: 'context',
            size: [width, height],
            format: configuration.format,
            usage: configuration.usage ?? TextureUsage.RENDER_ATTACHMENT,
          });
          presents.add(drop);
        }
        return current;
      },
    };
    const context = state as unknown as GPUCanvasContext;
    contexts.set(canvas, context);
    return context;
  };
  return { contextOf, present: (): void => { for (const drop of presents) drop(); } };
}
