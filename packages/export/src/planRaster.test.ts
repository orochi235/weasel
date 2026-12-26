/** How `rasterOfPlan` splits a plan its session cannot hold whole, and how it puts the tiles back. */
import { describe, expect, it } from 'vitest';
import type { PixelRenderPlan, RasterSession, RasterWindow } from '@weasel-js/core';
import { rasterOfPlan } from './planRaster';

/** A session whose buffer holds `limit`, every pixel it draws holding its frame column and row. */
function fakeSession(limit: { width: number; height: number }) {
  const windows: Array<{ size: { width: number; height: number }; window: RasterWindow | undefined }> = [];
  let whole = 0;
  const session = {
    bufferSize: () => limit,
    renderPlan: (plan: PixelRenderPlan) => {
      whole++;
      return { width: plan.width, height: plan.height, data: new Uint8ClampedArray(plan.width * plan.height * 4) };
    },
    renderCommands: (_c: unknown, size: { width: number; height: number }, options: { window?: RasterWindow }) => {
      windows.push({ size, window: options.window });
      const data = new Uint8ClampedArray(size.width * size.height * 4);
      for (let y = 0; y < size.height; y++) {
        for (let x = 0; x < size.width; x++) data.set([options.window!.x + x, options.window!.y + y, 7, 255], (y * size.width + x) * 4);
      }
      return { ...size, data };
    },
  } as unknown as RasterSession;
  return { session, windows, wholeRenders: () => whole };
}

const plan = (width: number, height: number): PixelRenderPlan => ({ width, height, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, commands: [] });
const placed = (w: { size: { width: number; height: number }; window: RasterWindow | undefined }) =>
  [w.window!.x, w.window!.y, w.size.width, w.size.height];

describe('rasterOfPlan', () => {
  it('draws a plan the buffer holds in one render', () => {
    const fake = fakeSession({ width: 64, height: 64 });
    expect(rasterOfPlan(fake.session, plan(64, 20)).width).toBe(64);
    expect(fake.wholeRenders()).toBe(1);
    expect(fake.windows).toEqual([]);
  });

  it('draws one it does not in tiles of the buffer\'s size, each pixel landing where the whole frame has it', () => {
    const fake = fakeSession({ width: 4, height: 3 });
    const img = rasterOfPlan(fake.session, plan(10, 7));
    expect(fake.wholeRenders()).toBe(0);
    expect(fake.windows.map(placed)).toEqual([
      [0, 0, 4, 3], [4, 0, 4, 3], [8, 0, 2, 3],
      [0, 3, 4, 3], [4, 3, 4, 3], [8, 3, 2, 3],
      [0, 6, 4, 1], [4, 6, 4, 1], [8, 6, 2, 1],
    ]);
    expect(fake.windows.every((w) => w.window!.dims.width === 10 && w.window!.dims.height === 7 && w.window!.dims.dpr === 1)).toBe(true);
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 10; x++) expect(Array.from(img.data.slice((y * 10 + x) * 4, (y * 10 + x) * 4 + 4))).toEqual([x, y, 7, 255]);
    }
  });

  it('tiles along the one side that does not fit', () => {
    const fake = fakeSession({ width: 100, height: 3 });
    rasterOfPlan(fake.session, plan(10, 7));
    expect(fake.windows.map(placed)).toEqual([[0, 0, 10, 3], [0, 3, 10, 3], [0, 6, 10, 1]]);
  });
});
