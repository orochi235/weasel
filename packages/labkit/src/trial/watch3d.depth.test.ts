import { afterEach, describe, expect, it, vi } from 'vitest';

// Stand-ins for the context prototypes the watch wraps, which jsdom does not have.
class FakeGl {
  constructor(readonly canvas: HTMLCanvasElement) {}
  enable(_cap: number): void {}
}
class FakeGpuTexture {
  createView(): object {
    return {};
  }
}
class FakeGpuContext {
  constructor(readonly canvas: HTMLCanvasElement) {}
  configure(_config: { device: object }): void {}
  getCurrentTexture(): FakeGpuTexture {
    return new FakeGpuTexture();
  }
}
class FakeGpuPass {
  setPipeline(_pipeline: object): void {}
}
/** The color attachments the last pass began with, as WebGPU reads them: consumed. */
let begunWith: unknown[] = [];
class FakeGpuEncoder {
  beginRenderPass(descriptor: unknown): FakeGpuPass {
    begunWith = [...((descriptor as { colorAttachments?: Iterable<unknown> }).colorAttachments ?? [])];
    return new FakeGpuPass();
  }
}
class FakeGpuDevice {
  createRenderPipeline(_descriptor: unknown): object {
    return {};
  }
  createRenderPipelineAsync(descriptor: {
    fails?: boolean;
    depthStencil?: object;
  }): Promise<object> {
    return descriptor.fails ? Promise.reject(new Error('invalid')) : Promise.resolve({});
  }
  createCommandEncoder(): FakeGpuEncoder {
    return new FakeGpuEncoder();
  }
}
Object.assign(globalThis, {
  WebGLRenderingContext: FakeGl,
  GPUCanvasContext: FakeGpuContext,
  GPUTexture: FakeGpuTexture,
  GPUCommandEncoder: FakeGpuEncoder,
  GPURenderPassEncoder: FakeGpuPass,
  GPUDevice: FakeGpuDevice,
});
const { install3dWatch, watch3d } = await import('./watch3d');
install3dWatch();

const DEPTH_TEST = 0x0b71;
const DEPTH = { depthStencil: { format: 'depth24plus', depthCompare: 'less' } };

/** One frame drawn into `context`'s canvas with `pipeline`, through a pass with a depth attachment
 *  when `depth` says so, as a 3D view draws one. */
function drawFrame(device: FakeGpuDevice, context: FakeGpuContext, pipeline: object, depth = true) {
  const pass = device.createCommandEncoder().beginRenderPass({
    colorAttachments: [{ view: context.getCurrentTexture().createView() }],
    ...(depth ? { depthStencilAttachment: { view: {} } } : {}),
  });
  pass.setPipeline(pipeline);
}

function trialHost(id: string): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('data-trial-id', id);
  document.body.append(host);
  return host;
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('watch3d, for a canvas that joins its trial late', () => {
  it('reports WebGL depth testing turned on again once the canvas is in the trial', () => {
    vi.useFakeTimers();
    const found = vi.fn();
    const host = trialHost('gl');
    watch3d(host, found);
    const canvas = document.createElement('canvas');
    const gl = new FakeGl(canvas);
    gl.enable(DEPTH_TEST);
    vi.advanceTimersByTime(5000);
    host.append(canvas);
    gl.enable(DEPTH_TEST);
    vi.runAllTimers();
    expect(found).toHaveBeenCalledOnce();
    expect(found).toHaveBeenCalledWith('WebGL with depth testing');
    gl.enable(DEPTH_TEST);
    vi.runAllTimers();
    expect(found).toHaveBeenCalledOnce();
  });

  it('reports a WebGPU canvas drawn again once it is in the trial', () => {
    vi.useFakeTimers();
    const found = vi.fn();
    const host = trialHost('gpu');
    watch3d(host, found);
    const canvas = document.createElement('canvas');
    const context = new FakeGpuContext(canvas);
    const device = new FakeGpuDevice();
    const pipeline = device.createRenderPipeline(DEPTH);
    drawFrame(device, context, pipeline);
    vi.advanceTimersByTime(5000);
    host.append(canvas);
    drawFrame(device, context, pipeline);
    vi.runAllTimers();
    expect(found).toHaveBeenCalledWith('WebGPU with depth testing');
  });
});

describe('watch3d, for WebGPU canvases sharing a device', () => {
  it('reports only the canvas a depth-tested pass draws into', () => {
    vi.useFakeTimers();
    const solid = vi.fn();
    const flat = vi.fn();
    const hosts = { solid: trialHost('solid'), flat: trialHost('flat') };
    watch3d(hosts.solid, solid);
    watch3d(hosts.flat, flat);
    const device = new FakeGpuDevice();
    const contexts = [hosts.solid, hosts.flat].map((host) => {
      const canvas = document.createElement('canvas');
      host.append(canvas);
      const context = new FakeGpuContext(canvas);
      context.configure({ device });
      return context;
    });
    drawFrame(device, contexts[0] as FakeGpuContext, device.createRenderPipeline(DEPTH));
    drawFrame(device, contexts[1] as FakeGpuContext, device.createRenderPipeline({}), false);
    vi.runAllTimers();
    expect(solid).toHaveBeenCalledOnce();
    expect(flat).not.toHaveBeenCalled();
  });

  it('reports a canvas whose pass lists its color attachments in a one-shot iterable, and leaves the pass them all', () => {
    vi.useFakeTimers();
    const found = vi.fn();
    const host = trialHost('iterated');
    watch3d(host, found);
    const canvas = document.createElement('canvas');
    host.append(canvas);
    const context = new FakeGpuContext(canvas);
    const device = new FakeGpuDevice();
    const view = context.getCurrentTexture().createView();
    const given = {
      colorAttachments: (function* () {
        yield { view };
      })(),
      depthStencilAttachment: { view: {} },
    };
    const pass = device.createCommandEncoder().beginRenderPass(given);
    pass.setPipeline(device.createRenderPipeline(DEPTH));
    vi.runAllTimers();
    expect(begunWith).toEqual([{ view }]);
    expect(found).toHaveBeenCalledWith('WebGPU with depth testing');
  });

  it("leaves a canvas reconfigured onto another device out of its former device's depth", () => {
    vi.useFakeTimers();
    const found = vi.fn();
    const host = trialHost('moved');
    watch3d(host, found);
    const canvas = document.createElement('canvas');
    host.append(canvas);
    const context = new FakeGpuContext(canvas);
    const before = new FakeGpuDevice();
    const now = new FakeGpuDevice();
    context.configure({ device: before });
    context.configure({ device: now });
    const other = new FakeGpuContext(document.createElement('canvas'));
    drawFrame(before, other, before.createRenderPipeline(DEPTH));
    drawFrame(now, context, now.createRenderPipeline({}), false);
    vi.runAllTimers();
    expect(found).not.toHaveBeenCalled();
  });

  it('counts an async depth-tested pipeline once it builds, and never one that fails', async () => {
    const found = vi.fn();
    const host = trialHost('async');
    watch3d(host, found);
    const canvas = document.createElement('canvas');
    host.append(canvas);
    const context = new FakeGpuContext(canvas);
    const device = new FakeGpuDevice();
    const failed = device.createRenderPipelineAsync({ ...DEPTH, fails: true });
    await expect(failed).rejects.toThrow('invalid');
    drawFrame(device, context, device.createRenderPipeline({}));
    await new Promise((r) => setTimeout(r, 10));
    expect(found).not.toHaveBeenCalled();
    drawFrame(device, context, await device.createRenderPipelineAsync(DEPTH));
    await vi.waitFor(() => expect(found).toHaveBeenCalledWith('WebGPU with depth testing'));
  });
});
