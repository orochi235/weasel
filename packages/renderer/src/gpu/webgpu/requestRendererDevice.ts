let shared: Promise<GPUDevice | null> | null = null;

/**
 * The page's one `GPUDevice` for renderers, requested on the first call and
 * shared by every later one; `null` where WebGPU is unavailable, or where
 * asking for it failed, which is warned about. A device that is lost, or a
 * request that failed, is forgotten, so the next call asks again. Unavailability
 * is not remembered either: a call made before `navigator.gpu` exists answers
 * `null`, and one made after it appears asks for a device.
 */
export function requestRendererDevice(): Promise<GPUDevice | null> {
  if (shared) return shared;
  const gpu = typeof navigator !== 'undefined' ? navigator.gpu : undefined;
  if (!gpu) return Promise.resolve(null);
  const forget = (): void => forgetRendererDevice(opening);
  const opening = open(gpu, forget).catch((err: unknown) => {
    console.warn('weasel: requesting a WebGPU device failed; drawing falls back as if WebGPU were unavailable:', err);
    forget();
    return null;
  });
  shared = opening;
  return opening;
}

/** Allow a new request before a device that is being released reports its loss. */
export function forgetRendererDevice(request: Promise<GPUDevice | null>): void {
  if (shared === request) shared = null;
}

async function open(gpu: GPU, forget: () => void): Promise<GPUDevice | null> {
  const adapter = await gpu.requestAdapter();
  // No adapter is also the answer while a lost GPU restarts: ask again next time.
  if (!adapter) {
    forget();
    return null;
  }
  // WebGPU's default is 8192 whatever the GPU takes, where a WebGL context offers the GPU's own.
  const device = await adapter.requestDevice({ requiredLimits: { maxTextureDimension2D: adapter.limits.maxTextureDimension2D } });
  let lost = false;
  void device.lost.then(() => {
    lost = true;
    forget();
  });
  await Promise.resolve();
  return lost ? null : device;
}
