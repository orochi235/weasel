/** An answer of no WebGPU device is asked again later, rather than kept for the page's life. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@weasel-js/renderer', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/renderer')>();
  return { ...real, requestRendererDevice: () => Promise.resolve(null) };
});

import { chooseBackend } from './canvasBackend';

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('an answer of no WebGPU device', () => {
  it('is asked again once it has stood a while', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1_000_000);
    if (chooseBackend(document.createElement('canvas'), 'auto', false).kind === 'wait') await settle();
    expect(chooseBackend(document.createElement('canvas'), 'auto', false)).toEqual({ kind: 'webgl2' });
    now.mockReturnValue(1_000_000 + 60_000);
    expect(chooseBackend(document.createElement('canvas'), 'auto', false).kind).toBe('wait');
    await settle();
    vi.restoreAllMocks();
  });
});
