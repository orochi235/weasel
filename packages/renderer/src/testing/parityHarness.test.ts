import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice, type FakeGpuDevice } from './fakeGpuDevice';
import { createGLRecorder } from './glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKind } from '../paintKinds';
import { BufferUsage } from '../gpu/webgpu/flags';

const requested: FakeGpuDevice[] = [];
beforeEach(() => {
  vi.stubGlobal('navigator', {
    gpu: {
      requestAdapter: async () => ({
        limits: { maxTextureDimension2D: 8192 },
        requestDevice: async () => {
          const fake = fakeGpuDevice();
          requested.push(fake);
          return fake.device;
        },
      }),
    },
  });
});

function raise(device: GPUDevice, message: string): void {
  device.dispatchEvent(Object.assign(new Event('uncapturederror'), { error: { message } }));
}

/** Canvases that open recorded contexts, and the `unconfigure` calls made on each WebGPU one. */
function stubCanvases(fake: FakeGpuDevice) {
  const unconfigured = new Map<HTMLCanvasElement, number>();
  const contexts: ReturnType<typeof createGLRecorder>[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement, kind: string) {
    if (kind === 'webgl2') {
      const recorder = createGLRecorder({ drawingBufferWidth: this.width, drawingBufferHeight: this.height });
      contexts.push(recorder);
      return recorder.gl;
    }
    const context = fake.contextOf(this);
    if (!unconfigured.has(this)) {
      unconfigured.set(this, 0);
      const unconfigure = context.unconfigure.bind(context);
      context.unconfigure = () => { unconfigured.set(this, unconfigured.get(this)! + 1); unconfigure(); };
    }
    return context;
  }) as typeof HTMLCanvasElement.prototype.getContext);
  return { unconfigured, contexts };
}

const { closeBackends, diff, openBackends, parityDevice, releaseDevice, renderBoth, renderEach, requireGpu, report, scoped, takeErrors } = await import('./parityHarness');
const { recordedDevices } = await import('./parityDevices');

afterEach(async () => {
  await closeBackends();
  releaseDevice();
  takeErrors();
  requested.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('parityDevice', () => {
  it('requests one device for concurrent first calls', async () => {
    const [a, b] = await Promise.all([parityDevice(), parityDevice()]);
    expect(a).toBe(b);
    expect(requested).toHaveLength(1);
  });

  it('requests a new device once the one it holds is lost', async () => {
    const first = await parityDevice();
    requested[0].lose('unknown');
    await Promise.resolve();
    await Promise.resolve();
    expect(await parityDevice()).not.toBe(first);
  });

  it.each(['lost', 'released'])('hears nothing more from a device once it is %s', async (end) => {
    await parityDevice();
    if (end === 'lost') requested[0].lose('unknown');
    else releaseDevice();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(takeErrors()).toEqual(end === 'lost' ? ['device lost: lost'] : []);
    await parityDevice();
    raise(requested[0].device, 'late');
    expect(takeErrors()).toEqual([]);
    raise(requested[1].device, 'current');
    expect(takeErrors()).toEqual(['uncaptured: current']);
  });

  it('holds no device it lost once its errors are taken, and no released one', async () => {
    for (let i = 0; i < 3; i++) {
      await parityDevice();
      requested[i].lose('unknown');
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(takeErrors()).toEqual(['device lost: lost']);
    }
    const last = await parityDevice();
    expect(recordedDevices()).toEqual([last]);
    releaseDevice();
    expect(recordedDevices()).toEqual([]);
  });

  it('still hears the shared device after a case closes', async () => {
    const device = await parityDevice();
    await closeBackends();
    raise(device, 'between cases');
    expect(takeErrors()).toEqual(['uncaptured: between cases']);
  });

  it("collects no browser copy into the canvas, but any scope's error whatever its label", async () => {
    const device = await parityDevice();
    raise(device, 'CopyTextureForBrowser: invalid texture');
    expect(takeErrors()).toEqual([]);
    requested[0].failPipelines = true;
    await expect(scoped(device, 'CopyTextureForBrowser', () => device.createRenderPipeline({} as GPURenderPipelineDescriptor)))
      .rejects.toThrow('invalid pipeline');
  });

  it('keeps the device a call opened while an earlier, released one was still opening', async () => {
    const released = parityDevice();
    releaseDevice();
    const kept = await parityDevice();
    expect(await released).not.toBe(kept);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await parityDevice()).toBe(kept);
    expect(requested).toHaveLength(2);
  });
});

it('skips a test, naming both backends, where the device names no vendor', async () => {
  stubCanvases(fakeGpuDevice());
  const skip = vi.fn();
  await requireGpu({ skip } as unknown as Parameters<typeof requireGpu>[0]);
  expect(skip).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/WebGL: .*; WebGPU: fake device$/));
});

describe('renderEach', () => {
  it('destroys its readback buffer when mapping it fails', async () => {
    const fake = fakeGpuDevice(4, 4);
    fake.failMaps = true;
    const { gl } = createGLRecorder({ drawingBufferWidth: 4, drawingBufferHeight: 4 });
    const b = {
      gl: { render() {} }, gpu: { render() {} }, glContext: gl, device: fake.device, width: 4, height: 4,
      canvas: Object.assign(fake.canvas, { getContext: () => fake.context }),
    } as unknown as Parameters<typeof renderEach>[0];
    await expect(renderEach(b, [])).rejects.toThrow();
    expect(fake.buffers.filter((o) => !o.destroyed)).toEqual([]);
  });
});

describe('openBackends', () => {
  it('lets go of the WebGL context when building the WebGPU renderer throws', async () => {
    const recorder = createGLRecorder();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string) => {
      if (kind === 'webgl2') return recorder.gl;
      throw new Error('no webgpu here');
    }) as typeof HTMLCanvasElement.prototype.getContext);
    await expect(openBackends({ width: 4, height: 4, dpr: 1 })).rejects.toThrow();
    expect(recorder.calls.some((c) => c.name === 'getExtension' && c.args[0] === 'WEBGL_lose_context')).toBe(true);
  });
});

describe('scoped', () => {
  it('keeps the error its function threw when the scope cannot be popped', async () => {
    const fake = fakeGpuDevice();
    vi.spyOn(fake.device, 'popErrorScope').mockRejectedValue(new DOMException('lost', 'OperationError'));
    await expect(scoped(fake.device, 'building', () => { throw new Error('the build failed'); })).rejects.toThrow('the build failed');
  });
});

describe('openBackends, when its build scope cannot be popped', () => {
  it('disposes both renderers and unconfigures the WebGPU canvas', async () => {
    const recorder = createGLRecorder();
    const fake = fakeGpuDevice();
    const unconfigure = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement, kind: string) {
      return kind === 'webgl2' ? recorder.gl : Object.assign(fake.contextOf(this), { unconfigure });
    }) as typeof HTMLCanvasElement.prototype.getContext);
    const device = await parityDevice();
    vi.spyOn(device, 'popErrorScope').mockRejectedValue(new DOMException('lost', 'OperationError'));
    const dispose = vi.spyOn(WeaselRenderer.prototype, 'dispose');
    await expect(openBackends({ width: 4, height: 4, dpr: 1 })).rejects.toThrow('lost');
    expect(dispose).toHaveBeenCalledTimes(2);
    expect(unconfigure).toHaveBeenCalled();
  });
});

describe('diff', () => {
  it('refuses readbacks of different sizes', () => {
    expect(() => diff(new Uint8Array(8), new Uint8Array(4), 2)).toThrow(/differ in size/);
    expect(() => diff(new Uint8Array(4), new Uint8Array(8), 1)).toThrow(/differ in size/);
  });
});

it('attributes errors to overlapping scope callers on the same device', async () => {
  const fake = fakeGpuDevice();
  fake.failPipelines = true;
  const [first, second] = await Promise.allSettled([
    scoped(fake.device, 'first', async () => { await Promise.resolve(); }),
    scoped(fake.device, 'second', async () => {
      fake.device.createRenderPipeline({} as GPURenderPipelineDescriptor);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }),
  ]);
  expect(first.status).toBe('fulfilled');
  expect(second).toMatchObject({ status: 'rejected', reason: { message: 'second: invalid pipeline' } });
  expect(takeErrors()).toEqual([]);
});

it('reports that WebGL2 could not open when there is no context', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  await expect(openBackends({ width: 4, height: 4, dpr: 1 })).rejects.toThrow(/would not open a WebGL2 context/);
});

it('destroys the staging buffer if command encoding throws', async () => {
  const fake = fakeGpuDevice(4, 4);
  const { gl } = createGLRecorder({ drawingBufferWidth: 4, drawingBufferHeight: 4 });
  vi.spyOn(fake.device, 'createCommandEncoder').mockImplementation(() => { throw new Error('encoding failed'); });
  const b = {
    gl: { render() {} }, gpu: { render() {} }, glContext: gl, device: fake.device, width: 4, height: 4,
    canvas: Object.assign(fake.canvas, { getContext: () => fake.context }),
  } as unknown as Parameters<typeof renderEach>[0];
  await expect(renderEach(b, [])).rejects.toThrow('encoding failed');
  expect(fake.buffers).toHaveLength(1);
  expect(fake.buffers[0].destroyed).toBe(true);
});

it('compares the borders of a flat multisampled fill', () => {
  const reference = new Uint8Array(3 * 3 * 4).fill(255);
  const clipped = reference.slice();
  clipped.fill(0, 2 * 3 * 4);
  expect(diff(reference, clipped, 3, true).over).toBe(3);
});

it('unconfigures a canvas when renderer allocation fails after configuration', async () => {
  const recorder = createGLRecorder();
  const device = await parityDevice();
  const fake = requested[0];
  vi.spyOn(device, 'createBuffer').mockImplementation(() => { throw new Error('allocation failed'); });
  const unconfigure = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement, kind: string) {
    return kind === 'webgl2' ? recorder.gl : Object.assign(fake.contextOf(this), { unconfigure });
  }) as typeof HTMLCanvasElement.prototype.getContext);
  await expect(openBackends({ width: 4, height: 4, dpr: 1 })).rejects.toThrow('allocation failed');
  expect(unconfigure).toHaveBeenCalledOnce();
});

it('uses current drawing buffer dimensions after resizing and rejects mismatched shapes', async () => {
  const fake = fakeGpuDevice(4, 4);
  const { gl, calls } = createGLRecorder({ drawingBufferWidth: 4, drawingBufferHeight: 4 });
  const b = {
    gl: { render() {} }, gpu: { render() {} }, glContext: gl, device: fake.device, width: 4, height: 4,
    canvas: Object.assign(fake.canvas, { getContext: () => fake.context }),
  } as unknown as Parameters<typeof renderEach>[0];
  fake.canvas.width = 8;
  fake.canvas.height = 6;
  Object.assign(gl.canvas, { width: 8, height: 6 });
  const frame = await renderEach(b, []);
  expect(frame.gl).toHaveLength(8 * 6 * 4);
  expect(frame.gpu).toHaveLength(8 * 6 * 4);
  expect(calls.find((call) => call.name === 'readPixels')?.args.slice(0, 4)).toEqual([0, 0, 8, 6]);
  Object.assign(gl.canvas, { width: 6, height: 8 });
  await expect(renderEach(b, [])).rejects.toThrow(/differ in size/);
});

it('resets pixel pack state before reading into a typed array', async () => {
  const fake = fakeGpuDevice(4, 4);
  const { gl, calls } = createGLRecorder({ drawingBufferWidth: 4, drawingBufferHeight: 4 });
  const b = {
    gl: { render() {} }, gpu: { render() {} }, glContext: gl, device: fake.device, width: 4, height: 4,
    canvas: Object.assign(fake.canvas, { getContext: () => fake.context }),
  } as unknown as Parameters<typeof renderEach>[0];
  await renderEach(b, []);
  const read = calls.findIndex((call) => call.name === 'readPixels');
  expect(calls.slice(0, read)).toContainEqual(expect.objectContaining({
    name: 'bindBuffer', args: [gl.PIXEL_PACK_BUFFER, null],
  }));
});

it('allows a scoped callback to await a nested scope on the same device', async () => {
  const fake = fakeGpuDevice();
  fake.failPipelines = true;
  await scoped(fake.device, 'outer', async () => {
    await expect(scoped(fake.device, 'inner', () => {
      fake.device.createRenderPipeline({} as GPURenderPipelineDescriptor);
    })).rejects.toThrow('inner: invalid pipeline');
  });
  expect(takeErrors()).toEqual([]);
});

const TEARDOWNS = [['closeBackends', closeBackends], ['releaseDevice', releaseDevice]] as const;

it.each(TEARDOWNS)('cancels an opening pair before acquiring contexts if %s runs during device setup', async (_, teardown) => {
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const opening = openBackends({ width: 4, height: 4, dpr: 1 });
  await teardown();
  await expect(opening).rejects.toThrow('backends closed during setup');
  expect(getContext).not.toHaveBeenCalled();
});

it.each(TEARDOWNS)('disposes an opening pair and rejects the open when %s runs during validation', async (_, teardown) => {
  const { gl } = createGLRecorder();
  const device = await parityDevice();
  const fake = requested[0];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement, kind: string) {
    return kind === 'webgl2' ? gl : fake.contextOf(this);
  }) as typeof HTMLCanvasElement.prototype.getContext);
  const dispose = vi.spyOn(WeaselRenderer.prototype, 'dispose');
  const popErrorScope = device.popErrorScope.bind(device);
  let reachValidation!: () => void;
  const validating = new Promise<void>((resolve) => { reachValidation = resolve; });
  let finishValidation!: () => void;
  const validation = new Promise<void>((resolve) => { finishValidation = resolve; });
  vi.spyOn(device, 'popErrorScope').mockImplementationOnce(async () => {
    const error = await popErrorScope();
    reachValidation();
    await validation;
    return error;
  });
  const opening = openBackends({ width: 4, height: 4, dpr: 1 });
  await validating;
  await teardown();
  expect(dispose).toHaveBeenCalledTimes(2);
  finishValidation();
  await expect(opening).rejects.toThrow('backends closed during setup');
  expect(dispose).toHaveBeenCalledTimes(2);
});

it('rejects a zero-area frame before acquiring a canvas texture', async () => {
  const fake = fakeGpuDevice(0, 4);
  const { gl } = createGLRecorder({ drawingBufferWidth: 0, drawingBufferHeight: 4 });
  const b = {
    gl: { render() {} }, gpu: { render() {} }, glContext: gl, device: fake.device, width: 0, height: 4,
    canvas: Object.assign(fake.canvas, { getContext: () => fake.context }),
  } as unknown as Parameters<typeof renderEach>[0];
  await expect(renderEach(b, [])).rejects.toThrow(/zero-area.*0×4/);
  expect(fake.textures).toHaveLength(0);
});

it('refuses a parity verdict when the interior filter skips every pixel', () => {
  const reference = Uint8Array.of(0, 0, 0, 255, 255, 255, 255, 255);
  const result = diff(reference, new Uint8Array(8), 2, true);
  expect(() => report('gradient', result, [])).toThrow(/no pixels compared/);
});

it('fails a matching comparison when the device raised a validation error', async () => {
  const device = await parityDevice();
  requested[0].failPipelines = true;
  device.createRenderPipeline({} as GPURenderPipelineDescriptor);
  const pixel = new Uint8Array(4);
  expect(() => report('matching frame', diff(pixel, pixel, 1))).toThrow(/WebGPU errors:.*invalid pipeline/);
});

it('resizes both parity drawing buffers with their renderers', async () => {
  const { gl } = createGLRecorder();
  await parityDevice();
  const fake = requested[0];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return fake.contextOf(this);
    Object.defineProperties(gl, {
      canvas: { configurable: true, value: this },
      drawingBufferWidth: { configurable: true, get: () => this.width },
      drawingBufferHeight: { configurable: true, get: () => this.height },
    });
    return gl;
  }) as typeof HTMLCanvasElement.prototype.getContext);
  const backends = await openBackends({ width: 4, height: 4, dpr: 1 });
  for (const renderer of [backends.gl, backends.gpu]) renderer.resize({ width: 8, height: 6, dpr: 1 });
  const frame = await renderEach(backends, []);
  expect(frame.gl).toHaveLength(8 * 6 * 4);
  expect(frame.gpu).toHaveLength(frame.gl.length);
});

describe('closeBackends', () => {
  const FRAME = [{
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { kind: 'leaky' } },
  }] as unknown as DrawCommand[];

  it('lets go of every pair when a paint throws on release, then throws what it threw', async () => {
    await parityDevice();
    const { unconfigured, contexts } = stubCanvases(requested[0]);
    const unregister = registerPaintDrawKind({
      id: 'leaky',
      bind: (ctx) => { ctx.resources.onRelease(() => { throw new Error('release failed'); }); return null; },
    });
    try {
      const pairs = [await openBackends({ width: 4, height: 4, dpr: 1 }), await openBackends({ width: 4, height: 4, dpr: 1 })];
      for (const pair of pairs) pair.gl.render(FRAME);
      await expect(closeBackends()).rejects.toThrow(AggregateError);
      expect([...unconfigured.values()]).toEqual([1, 1]);
      for (const { calls } of contexts) {
        expect(calls.some((c) => c.name === 'getExtension' && c.args[0] === 'WEBGL_lose_context')).toBe(true);
      }
      (await openBackends({ width: 4, height: 4, dpr: 1 })).gl.render(FRAME);
      await expect(closeBackends()).rejects.toThrow('release failed');
    } finally {
      unregister();
    }
  });
});

it('disposes an open pair and destroys the device on release, though disposing throws', async () => {
  const device = await parityDevice();
  const { unconfigured } = stubCanvases(requested[0]);
  const b = await openBackends({ width: 4, height: 4, dpr: 1 });
  const dispose = b.gl.dispose.bind(b.gl);
  b.gl.dispose = () => { dispose(); throw new Error('dispose failed'); };
  expect(releaseDevice).toThrow('dispose failed');
  expect([...unconfigured.values()]).toEqual([1]);
  expect(await device.lost).toMatchObject({ reason: 'destroyed' });
  await expect(renderEach(b, [])).rejects.toThrow(/closed pair/);
  expect(await parityDevice()).not.toBe(device);
});

it('refuses a frame on a closed pair without configuring its canvas again', async () => {
  await parityDevice();
  stubCanvases(requested[0]);
  const b = await openBackends({ width: 4, height: 4, dpr: 1 });
  await renderEach(b, []);
  await closeBackends();
  await expect(renderEach(b, [])).rejects.toThrow(/closed pair/);
  expect((requested[0].contextOf(b.canvas) as unknown as { configured: boolean }).configured).toBe(false);
});

describe('a frame that raises a GPU error', () => {
  const RECT: DrawCommand[] = [{
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { color: '#ff0000' } },
  }];

  /** A pair on the shared device, whose renderer hands a refused pipeline on as an uncaptured error. */
  async function refusingPair() {
    vi.stubGlobal('GPUUncapturedErrorEvent', class extends Event {
      readonly error: GPUError;
      constructor(type: string, init: { error: GPUError }) {
        super(type);
        this.error = init.error;
      }
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await parityDevice();
    stubCanvases(requested[0]);
    const b = await openBackends({ width: 4, height: 4, dpr: 1 });
    requested[0].failPipelines = true;
    return b;
  }

  it('fails on a pipeline the renderer had refused, with no report', async () => {
    const b = await refusingPair();
    await expect(renderEach(b, RECT)).rejects.toThrow(/WebGPU errors: uncaptured: invalid pipeline/);
  });

  it('fails on a refusal that arrives after its readback, and passes the next frame', async () => {
    const b = await refusingPair();
    const { device } = b;
    const pop = device.popErrorScope.bind(device);
    const render = b.gpu.render.bind(b.gpu);
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let drawing = false;
    vi.spyOn(b.gpu, 'render').mockImplementation((...args) => {
      drawing = true;
      try { render(...args); } finally { drawing = false; }
    });
    vi.spyOn(device, 'popErrorScope').mockImplementation(() => {
      const popped = pop();
      return drawing ? held.then(() => popped) : popped;
    });
    const frames = Promise.allSettled([renderEach(b, RECT), renderEach(b, RECT)]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    const [first, second] = await frames;
    expect(first).toMatchObject({ status: 'rejected', reason: { message: expect.stringMatching(/invalid pipeline/) } });
    expect(second.status).toBe('fulfilled');
  });

  it('leaves nothing for the next case when its readback fails', async () => {
    const device = await parityDevice();
    const fake = requested[0];
    stubCanvases(fake);
    const b = await openBackends({ width: 4, height: 4, dpr: 1 });
    fake.failMaps = true;
    raise(device, 'invalid copy');
    await expect(renderEach(b, [])).rejects.toMatchObject({ name: 'OperationError' });
    raise(device, 'after the frame');
    await closeBackends();
    fake.failMaps = false;
    const next = await openBackends({ width: 4, height: 4, dpr: 1 });
    const { gl } = await renderEach(next, []);
    expect(report('clean', diff(gl, gl, 4))).toMatch(/^parity clean: max 0/);
  });
});

describe('GPU errors belong to the device and frame that raised them', () => {
  /** A hand-built pair on `fake`'s device whose WebGPU render runs `onRender`. */
  function pairOn(fake: FakeGpuDevice, onRender: () => void = () => {}) {
    const canvas: { width: number; height: number; getContext?: () => GPUCanvasContext } = { width: 4, height: 4 };
    canvas.getContext = () => fake.contextOf(canvas);
    const { gl } = createGLRecorder({ drawingBufferWidth: 4, drawingBufferHeight: 4 });
    return {
      gl: { render() {} }, gpu: { render: onRender }, glContext: gl, device: fake.device, width: 4, height: 4, canvas,
    } as unknown as Parameters<typeof renderEach>[0];
  }

  it('fails only the overlapping frame whose work raised one', async () => {
    const device = await parityDevice();
    const fake = requested[0];
    const [first, second] = await Promise.allSettled([
      renderEach(pairOn(fake), []),
      renderEach(pairOn(fake, () => raise(device, 'from the second')), []),
    ]);
    expect(first.status).toBe('fulfilled');
    expect(second).toMatchObject({ status: 'rejected', reason: { message: expect.stringMatching(/from the second/) } });
  });

  it('fails a frame whose device parityDevice never opened, and passes the next', async () => {
    const fake = fakeGpuDevice();
    await expect(renderEach(pairOn(fake, () => raise(fake.device, 'unheard')), [])).rejects.toThrow(/uncaptured: unheard/);
    await expect(renderEach(pairOn(fake), [])).resolves.toBeDefined();
    expect(takeErrors()).toEqual([]);
  });

  it('reports the loss of a device once, however many frames follow it', async () => {
    const fake = fakeGpuDevice();
    fake.lose('unknown');
    await expect(renderEach(pairOn(fake), [])).rejects.toThrow();
    takeErrors();
    await expect(renderEach(pairOn(fake), [])).rejects.toThrow();
    expect(takeErrors()).toEqual([]);
    expect(recordedDevices()).toEqual([]);
  });

  it("passes a replacement device's first frame, leaving the old device's loss to be taken", async () => {
    await parityDevice();
    requested[0].lose('unknown');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await parityDevice();
    await expect(renderEach(pairOn(requested[1]), [])).resolves.toBeDefined();
    expect(takeErrors()).toEqual(['device lost: lost']);
  });

  it("reports a replacement device's clean comparison, leaving the old device's loss to be taken", async () => {
    await parityDevice();
    requested[0].lose('unknown');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await parityDevice();
    const drawn = await renderBoth(pairOn(requested[1]), []);
    const { device: _, ...bare } = drawn;
    expect(report('drawn', drawn)).toMatch(/^parity drawn: max 0/);
    expect(report('bare', bare)).toMatch(/^parity bare: max 0/);
    expect(takeErrors()).toEqual(['device lost: lost']);
  });

  it('reports the loss of the shared device where nothing replaced it', async () => {
    await parityDevice();
    requested[0].lose('unknown');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const pixel = new Uint8Array(4);
    expect(() => report('after the loss', diff(pixel, pixel, 1))).toThrow(/device lost: lost/);
  });

  it('reports nothing of a device released before its loss arrived', async () => {
    await parityDevice();
    requested[0].lose('unknown');
    releaseDevice();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(takeErrors()).toEqual([]);
  });

  /** A frame on the shared device held at its readback until `finish`. */
  async function heldFrame() {
    const device = await parityDevice();
    stubCanvases(requested[0]);
    const b = await openBackends({ width: 4, height: 4, dpr: 1 });
    const make = device.createBuffer.bind(device);
    let reachMap!: () => void;
    const mapping = new Promise<void>((resolve) => { reachMap = resolve; });
    let finish!: () => void;
    const mapped = new Promise<void>((resolve) => { finish = resolve; });
    const createBuffer = vi.spyOn(device, 'createBuffer').mockImplementation((desc) => {
      const buffer = make(desc);
      if (desc.usage & BufferUsage.MAP_READ) {
        const map = buffer.mapAsync.bind(buffer);
        buffer.mapAsync = async (...args) => {
          reachMap();
          await mapped;
          return map(...args);
        };
      }
      return buffer;
    });
    const frame = renderEach(b, []);
    await mapping;
    createBuffer.mockRestore();
    return { device, frame, finish };
  }

  it('closes only once a frame in flight has settled, and leaves the next case its errors', async () => {
    const { device, frame, finish } = await heldFrame();
    const refused = expect(frame).rejects.toThrow(/closed pair/);
    let settled = false;
    const closing = closeBackends().then(() => { settled = true; });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false);
    finish();
    await closing;
    raise(device, 'the next case');
    await refused;
    expect(takeErrors()).toEqual(['uncaptured: the next case']);
  });

  it("drops a closed frame's late error rather than fail the next frame with it", async () => {
    const { device, frame, finish } = await heldFrame();
    const refused = expect(frame).rejects.toThrow(/closed pair/);
    const closing = closeBackends();
    raise(device, 'from the closed frame');
    finish();
    await closing;
    await refused;
    const next = await openBackends({ width: 4, height: 4, dpr: 1 });
    await expect(renderEach(next, [])).resolves.toBeDefined();
  });
});
