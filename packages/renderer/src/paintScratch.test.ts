import { describe, expect, it } from 'vitest';
import { PaintScratch } from './paintScratch';
import type { GpuDevice } from './gpu/types';

function fakeGpu(maxTextureSize = 8192): { gpu: GpuDevice; live: Set<object> } {
  const live = new Set<object>();
  const gpu = {
    limits: { maxTextureSize },
    createTarget: (o: { width: number; height: number }) => { const t = { ...o }; live.add(t); return t; },
    deleteTarget: (t: object) => { live.delete(t); },
  } as unknown as GpuDevice;
  return { gpu, live };
}

describe('PaintScratch', () => {
  it('does not grow to the product of a wide region and a tall one', () => {
    const { gpu, live } = fakeGpu();
    const scratch = new PaintScratch(gpu);
    scratch.acquire(4096, 64);
    const tall = scratch.acquire(64, 4096);
    expect(tall.width * tall.height).toBe(64 * 4096);
    expect(live.size).toBe(2);
  });

  it('reuses incompatible regions across frames and releases an unused shape', () => {
    const { gpu, live } = fakeGpu();
    const scratch = new PaintScratch(gpu);
    scratch.beginFrame();
    const wide = scratch.acquire(4096, 64);
    const tall = scratch.acquire(64, 4096);
    scratch.beginFrame();
    expect(scratch.acquire(4096, 64)).toBe(wide);
    expect(scratch.acquire(64, 4096)).toBe(tall);
    scratch.beginFrame();
    scratch.acquire(4096, 64);
    scratch.beginFrame();
    expect(live).toEqual(new Set([wide.target]));
    scratch.release();
    expect(live.size).toBe(0);
  });

  it('still grows both sides when the combined buffer stays close to either region', () => {
    const { gpu } = fakeGpu();
    const scratch = new PaintScratch(gpu);
    scratch.acquire(500, 300);
    const t = scratch.acquire(300, 900);
    expect([t.width, t.height]).toEqual([512, 1024]);
    expect(scratch.acquire(400, 1000)).toBe(t);
  });

  it('covers every region it hands out', () => {
    const { gpu } = fakeGpu();
    const scratch = new PaintScratch(gpu);
    for (const [w, h] of [[4096, 64], [64, 4096], [700, 700], [3000, 100]] as const) {
      const t = scratch.acquire(w, h);
      expect(t.width).toBeGreaterThanOrEqual(w);
      expect(t.height).toBeGreaterThanOrEqual(h);
    }
  });
});
