/** A canvas refused for the backend it asked for can still be painted with another. */
import { afterEach, describe, expect, it, vi } from 'vitest';

const gpu = vi.hoisted(() => ({ device: null as GPUDevice | null }));

vi.mock('@weasel-js/renderer', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/renderer')>();
  return { ...real, requestRendererDevice: () => Promise.resolve(gpu.device) };
});

import { leaseCanvasRenderer } from './canvasRenderer';

const size = { width: 10, height: 10, dpr: 1 };
const setupGetContext = HTMLCanvasElement.prototype.getContext;
const settle = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = setupGetContext;
  vi.restoreAllMocks();
});

describe('a canvas refused WebGPU where there is none', () => {
  it('still opens WebGL 2 when it asks for that instead', async () => {
    const getContext = vi.fn(() => null);
    HTMLCanvasElement.prototype.getContext = getContext as unknown as HTMLCanvasElement['getContext'];
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const canvas = document.createElement('canvas');
    const lease = leaseCanvasRenderer();
    if (lease.bind(canvas, size, { backend: 'webgpu' }) === null) await settle();
    expect(lease.bind(canvas, size, { backend: 'webgpu' })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(lease.bind(canvas, size, { backend: 'webgpu' })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    getContext.mockClear();
    lease.bind(canvas, size, { backend: 'webgl2' });
    expect(getContext).toHaveBeenCalledWith('webgl2', expect.anything());
    lease.release();
  });
});
