/**
 * A stand-in `GPUDevice` for jsdom tests of the WebGPU layer: every object it
 * hands out records what was called on it, and nothing draws. Tests read
 * which buffers and textures were destroyed, what each encoder encoded, and
 * steer the promises a real device settles (`lose`, `failMaps`, `failPipelines`,
 * `failModules`).
 */

import { TextureUsage } from '../gpu/webgpu/flags';
import { fakeMappings } from './fakeMapping';
import { recordedArg } from './recordedArg';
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
  const mappings = fakeMappings(() => (isLost || state.failMaps ? 'lost' : null));
  const { raise, ...errors } = fakeErrors();

  const buffer = (desc: GPUBufferDescriptor) => {
    const record: FakeGpuObject = { label: desc.label ?? 'buffer', desc: { ...desc }, destroyed: false };
    const mapping = mappings.open(desc, () => record.destroyed);
    buffers.push(record);
    return Object.assign(mapping, {
      label: desc.label ?? '', size: desc.size, usage: desc.usage,
      destroy: () => {
        record.destroyed = true;
        mapping.unmap();
      },
    }) as unknown as GPUBuffer;
  };

  const texture = (desc: GPUTextureDescriptor) => {
    const record: FakeGpuObject = { label: desc.label ?? 'texture', desc: { ...desc }, destroyed: false };
    textures.push(record);
    const size = desc.size;
    const [width, height = 1, depthOrArrayLayers = 1] = Symbol.iterator in size
      ? Array.from(size)
      : [size.width, size.height, size.depthOrArrayLayers];
    return {
      label: desc.label ?? '', width, height, depthOrArrayLayers, format: desc.format, usage: desc.usage,
      sampleCount: desc.sampleCount ?? 1, mipLevelCount: desc.mipLevelCount ?? 1, dimension: desc.dimension ?? '2d',
      createView: (view?: GPUTextureViewDescriptor) => ({ texture: record, desc: view }),
      destroy: () => { record.destroyed = true; },
    } as unknown as GPUTexture;
  };

  const renderPass = (desc: GPURenderPassDescriptor) => {
    const calls: unknown[][] = [];
    passes.push({ desc: recordedPass(desc), calls });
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
    queue: { writeBuffer() {}, writeTexture() {}, copyExternalImageToTexture() {}, submit() {} },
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
      if ((desc.vertex.module as { broken?: boolean }).broken) raise('validation', { message: 'invalid pipeline' });
      else if (state.failPipelines) {
        raise(state.failPipelines === true ? 'validation' : state.failPipelines, { message: 'invalid pipeline' } as GPUError);
      }
      return { getBindGroupLayout: () => ({}) };
    },
    ...errors,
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

/** A device's error scopes, and the events for what no scope takes. */
function fakeErrors() {
  const scopes: { filter: GPUErrorFilter; error: GPUError | null }[] = [];
  const events = new EventTarget();
  return {
    raise(filter: GPUErrorFilter, error: GPUError): void {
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

function recordedPass(desc: GPURenderPassDescriptor): GPURenderPassDescriptor {
  const { depthStencilAttachment: depth, timestampWrites: times } = desc;
  return {
    ...desc,
    colorAttachments: Array.from(desc.colorAttachments, (color) => color && {
      ...color,
      ...(color.clearValue && { clearValue: recordedColor(color.clearValue) }),
    }),
    ...(depth && { depthStencilAttachment: { ...depth } }),
    ...(times && { timestampWrites: { ...times } }),
  };
}

const recordedColor = (color: GPUColor): GPUColor => (Symbol.iterator in color ? Array.from(color) : { ...color });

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
        configuration = { ...descriptor };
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
