import { afterEach, expect, it, vi } from 'vitest';
import { requestRendererDevice, WeaselRenderer } from '@weasel-js/renderer';

vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...await importOriginal<typeof import('@weasel-js/renderer')>(),
  requestRendererDevice: vi.fn(),
  WeaselRenderer: vi.fn(function (options: { gl?: WebGL2RenderingContext }) {
    if (options.gl?.isContextLost()) throw new Error('context lost');
    return { backend: options.gl ? 'webgl2' : 'webgpu', isContextLost: () => false, setTarget: vi.fn(), dispose: vi.fn() };
  }),
}));

const size = { width: 10, height: 10 };
const webgpu = { backend: 'webgpu' } as const;
const tile = { ...webgpu, tile: { x: 0, y: 0 } };
const gl = { enable() {}, isContextLost: () => false };

function canvasWith(context: (kind: string) => unknown) {
  const canvas = document.createElement('canvas');
  vi.spyOn(canvas, 'getContext').mockImplementation(context as typeof canvas.getContext);
  return canvas;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(WeaselRenderer).mockClear();
});

it('can bind the whole canvas with WebGPU after a tile cannot open WebGL', async () => {
  vi.resetModules();
  const { leaseCanvasRenderer } = await import('./canvasRenderer');
  vi.stubGlobal('WebGL2RenderingContext', class {});
  const device = Promise.resolve({ lost: new Promise(() => {}) } as GPUDevice);
  vi.mocked(requestRendererDevice).mockReturnValue(device);
  const canvas = canvasWith((kind) => kind === 'webgpu' ? {} : null);
  const lease = leaseCanvasRenderer();
  expect(lease.bind(canvas, size, tile)).toBeNull();
  lease.bind(canvas, size, webgpu);
  await device;
  expect(lease.bind(canvas, size, webgpu)?.backend).toBe('webgpu');
  lease.release();
});

it('can bind a WebGL tile after the whole canvas cannot open WebGPU', async () => {
  vi.resetModules();
  const { leaseCanvasRenderer } = await import('./canvasRenderer');
  vi.mocked(requestRendererDevice).mockResolvedValue(null);
  const canvas = canvasWith((kind) => kind === 'webgl2' ? gl : null);
  const lease = leaseCanvasRenderer();
  expect(lease.bind(canvas, size, webgpu)).toBeNull();
  await Promise.resolve();
  expect(lease.bind(canvas, size, webgpu)).toBeNull();
  expect(lease.bind(canvas, size, tile)?.backend).toBe('webgl2');
  lease.release();
});
