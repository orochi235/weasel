/**
 * A WebGPU renderer can report its device lost before the backend's own loss reaction has run, when something
 * else watched the device first. A paint in between must not rebuild on the dead device.
 */
import { describe, expect, it, vi } from 'vitest';
import { WeaselRenderer } from '@weasel-js/renderer';
import { fakeGpuDevice } from '@weasel-js/renderer/testing/fakeGpuDevice';

const gpu = vi.hoisted(() => ({ fake: null as ReturnType<typeof fakeGpuDevice> | null }));

vi.mock('@weasel-js/renderer', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/renderer')>();
  return { ...real, requestRendererDevice: () => Promise.resolve(gpu.fake!.device) };
});

import { leaseCanvasRenderer } from './canvasRenderer';

const size = { width: 10, height: 10, dpr: 1 };
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('a WebGPU device lost while its loss reaction is still queued', () => {
  it('is not built on again', async () => {
    const fake = gpu.fake = fakeGpuDevice();
    HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
      return kind === 'webgpu' ? fake.contextOf(this) : null;
    }) as HTMLCanvasElement['getContext'];
    // Another renderer on the device hears it go before the canvas backend does.
    const first = new WeaselRenderer({ gpu: { device: fake.device, canvas: document.createElement('canvas') }, width: 10, height: 10, dpr: 1 });
    const lease = leaseCanvasRenderer({ backend: () => 'webgpu' });
    const canvas = document.createElement('canvas');
    let between: unknown = 'unset';
    void fake.device.lost.then(() => { between = lease.bind(canvas, size); });
    if (!lease.bind(canvas, size)) await settle();
    expect(lease.bind(canvas, size)?.backend).toBe('webgpu');

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.lose();
    await settle();
    expect(between).toBeNull();
    error.mockRestore();
    lease.release();
    first.dispose();
  });
});
