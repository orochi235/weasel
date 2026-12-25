import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('requestRendererDevice', () => {
  it("asks for the adapter's largest texture, as a WebGL context offers it, not WebGPU's default 8192", async () => {
    const requestDevice = vi.fn(async () => ({ lost: new Promise(() => {}) }));
    vi.stubGlobal('navigator', {
      gpu: { requestAdapter: async () => ({ limits: { maxTextureDimension2D: 16384 }, requestDevice }) },
    });
    const { requestRendererDevice } = await import('./requestRendererDevice');
    await requestRendererDevice();
    expect(requestDevice).toHaveBeenCalledWith({ requiredLimits: { maxTextureDimension2D: 16384 } });
  });

  it('warns when the device request fails, resolves null, and asks again on the next call', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const requestDevice = vi.fn()
      .mockRejectedValueOnce(new Error('limit refused'))
      .mockResolvedValueOnce({ lost: new Promise(() => {}) });
    vi.stubGlobal('navigator', {
      gpu: { requestAdapter: async () => ({ limits: { maxTextureDimension2D: 16384 }, requestDevice }) },
    });
    const { requestRendererDevice } = await import('./requestRendererDevice');
    expect(await requestRendererDevice()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![1]).toEqual(new Error('limit refused'));
    expect(await requestRendererDevice()).not.toBeNull();
    expect(requestDevice).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('returns null when the request fulfills with an already-lost device', async () => {
    const healthy = { lost: new Promise(() => {}) };
    const requestDevice = vi.fn().mockResolvedValueOnce({ lost: Promise.resolve({}) }).mockResolvedValueOnce(healthy);
    vi.stubGlobal('navigator', {
      gpu: { requestAdapter: async () => ({ limits: { maxTextureDimension2D: 8192 }, requestDevice }) },
    });
    const { requestRendererDevice } = await import('./requestRendererDevice');
    expect(await requestRendererDevice()).toBeNull();
    expect(await requestRendererDevice()).toBe(healthy);
  });

  it('asks again after finding no adapter, as while a lost GPU restarts', async () => {
    const requestAdapter = vi.fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ limits: { maxTextureDimension2D: 16384 }, requestDevice: async () => ({ lost: new Promise(() => {}) }) });
    vi.stubGlobal('navigator', { gpu: { requestAdapter } });
    const { requestRendererDevice } = await import('./requestRendererDevice');
    expect(await requestRendererDevice()).toBeNull();
    expect(await requestRendererDevice()).not.toBeNull();
    expect(requestAdapter).toHaveBeenCalledTimes(2);
  });

  it('does not remember that WebGPU was missing: a call after navigator.gpu appears gets a device', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('navigator', {});
    const { requestRendererDevice } = await import('./requestRendererDevice');
    expect(await requestRendererDevice()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    const device = { lost: new Promise(() => {}) };
    vi.stubGlobal('navigator', {
      gpu: { requestAdapter: async () => ({ limits: { maxTextureDimension2D: 8192 }, requestDevice: async () => device }) },
    });
    expect(await requestRendererDevice()).toBe(device);
    warn.mockRestore();
  });
});
