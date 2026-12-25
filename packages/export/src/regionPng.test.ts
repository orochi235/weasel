/**
 * How `exportRegionPng` holds what it is handed: its options as they were when called.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { plainScene } from './testing/plainScene';
import { capturePngRegion } from './regionPng';
import { pageRegion } from './exportPages';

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
});
