// @vitest-environment node
import type { CanvasSource } from '@weasel-js/loupe';
import { afterEach, expect, it, vi } from 'vitest';
import { createPixelSource } from './pixelSource';

afterEach(() => vi.unstubAllGlobals());

// A worker has no document; this file runs where there is none.
it('captures an offscreen canvas with no document, as in a worker', async () => {
  expect(typeof document).toBe('undefined');
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ close() {} })),
  );
  const source = {
    canvas: { width: 400, height: 200 },
    captured: false,
    box: () => ({ x: 0, y: 0, width: 200, height: 100 }),
    capture: () => {},
    frame: () => ({ width: 400, height: 200 }),
    pixel: () => null,
    retain: () => () => {},
    subscribeFrame: () => () => {},
  } as unknown as CanvasSource;
  const pixels = createPixelSource<null>({ source, onFrame: () => {} });
  const got = await pixels.capture?.({
    lensId: 'a',
    reticle: { x: 100, y: 50 },
    factor: 4,
    size: { width: 80, height: 40 },
    conditions: null,
    dpr: 1,
  });
  expect(got).toMatchObject({ dpr: 2 });
});
