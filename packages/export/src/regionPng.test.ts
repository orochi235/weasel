/**
 * How `exportRegionPng` holds what it is handed and what it opens: its options
 * as they were when called, and its WebGL2 context only until the pixels are
 * read back.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { createRasterSession, rasterToPng, type RasterSession } from '@weasel-js/core';
import { plainScene } from './testing/plainScene';
import { capturePngRegion, exportRegionPng } from './regionPng';
import { pageRegion } from './exportPages';

vi.mock('@weasel-js/core', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/core')>();
  return { ...real, createRasterSession: vi.fn(), rasterToPng: vi.fn() };
});

const bitmap = (src: string) => ({ width: 4, height: 4, src, close() {} }) as unknown as ImageBitmap;
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** Image loads that wait until `release(src)`. */
function heldLoads() {
  const waiting = new Map<string, () => void>();
  __setImageLoaderForTests((src: string) => new Promise<ImageBitmap>((resolve) => {
    waiting.set(src, () => resolve(bitmap(src)));
  }));
  return { release: (src: string) => waiting.get(src)?.() };
}

beforeEach(() => _resetImageCacheForTests());
afterEach(() => _resetImageCacheForTests());

describe('exportRegionPng', () => {
  it('reads its options when called, so a caller reusing the object for its next export reaches none in flight', async () => {
    const { scene, pages } = plainScene();
    const loads = heldLoads();
    scene.add({ id: 'i', kind: 'mark', layer: 'main', parent: null, pose: { x: 150, y: 10, width: 20, height: 20 }, data: { image: { src: 'slow' } } } as never);
    const opts = { scale: 1 };
    const plan = capturePngRegion(scene, pageRegion(pages[0]!), opts);
    await tick();
    opts.scale = 2;
    loads.release('slow');
    expect((await plan).width).toBe(200);
  });

  it('lets its WebGL2 context go once the pixels are read back, before the PNG is encoded', async () => {
    const { scene, pages } = plainScene();
    const events: string[] = [];
    vi.mocked(createRasterSession).mockReturnValue({
      renderPlan: () => { events.push('read back'); return { width: 1, height: 1, data: new Uint8ClampedArray(4) }; },
      dispose: () => { events.push('dispose'); },
    } as unknown as RasterSession);
    vi.mocked(rasterToPng).mockImplementation(async () => { events.push('encode'); return new Blob([], { type: 'image/png' }); });
    await exportRegionPng(scene, pageRegion(pages[0]!), { scale: 1 });
    expect(events).toEqual(['read back', 'dispose', 'encode']);
  });
});
